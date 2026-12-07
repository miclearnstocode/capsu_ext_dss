from decimal import Decimal, ROUND_HALF_UP
from flask import Blueprint, abort, g, jsonify, request

from backend.auth import authenticated, campus_scope
from backend.db import db
from backend.routes.lookups import campus_column, quarter_options
from backend.training import RATING_COLUMNS, duration_weight, positive_integer

blueprint = Blueprint("reports", __name__)
STATUSES = ("Pending", "Hold", "Approved", "Rejected")
MONITORING_COLUMNS = (
    "a1_rec_impl_programs", "a1_a", "a2_num_benef_serv", "a3_comm_rated_good_or_better",
    "a3_a_rated_timeliness_good_or_better", "a4_num_adopters_engaged", "a5_num_impact_assesment",
    "a5_a", "a5_b_awards_related_extension", "a5_1_num_technologies", "a5_2_num_viable_demo",
    "a6_funding_extension_services", "a6_1_utilization_rate_all_funds", "a7_supp_environment",
    "b_linkages", "c_publication_num", "d_institutionalized_monitoring", "e_num_extension_activities_featured",
    "f_hrcesce",
)


def ratio(numerator, denominator, multiplier=1):
    if not denominator:
        return None
    return (Decimal(numerator * multiplier) / denominator).quantize(Decimal(".01"), rounding=ROUND_HALF_UP)


def survey_summary(counts):
    responses = sum(counts)
    good_or_better = sum(counts[2:])
    return {
        "counts": counts,
        "responses": responses,
        "average": ratio(sum(score * count for score, count in enumerate(counts, 1)), responses),
        "good_or_better": good_or_better,
        "good_or_better_percent": ratio(good_or_better, responses, 100),
    }


def summarize(rows):
    approved = [row for row in rows if row["status"] == "Approved"]
    statuses = {status.lower(): sum(row["status"] == status for row in rows) for status in STATUSES}
    return {
        **statuses,
        "submitted": len(rows),
        "supporting_documents": sum(bool(row.get("attachment_available", row["support_file_path"])) for row in rows),
        "training_days": sum(row["duration"] or 0 for row in approved),
        "trainees": sum(row["num_persons_trained"] or 0 for row in approved),
        "weighted_trainees": sum((row["weighted_trainees"] or 0 for row in approved), Decimal(0)),
        "surveyed": sum(row["num_trainees_surveyed"] or 0 for row in approved),
        "quality": survey_summary([sum(row[f"quality_{score}"] or 0 for row in approved) for score in range(1, 6)]),
        "timeliness": survey_summary([sum(row[f"timeliness_{score}"] or 0 for row in approved) for score in range(1, 6)]),
    }


def selected_id(field):
    value = request.args.get(field)
    if value in (None, ""):
        return None
    try:
        number = positive_integer(value, field, 2**64 - 1)
    except ValueError as error:
        abort(400, str(error))
    if not number:
        abort(400, f"Choose a valid {field}.")
    return number


def submission_training_report(cursor, quarters, quarter_id, campus_id):
    quarter = next((item for item in quarters if item["id"] == quarter_id), None) if quarter_id else quarters[0]
    if not quarter:
        abort(404, "That reporting quarter does not exist.")

    campus = campus_column(cursor)
    scope, parameters = campus_scope("c.id")
    if campus_id is not None:
        scope += " AND c.id = %s"
        parameters = (*parameters, campus_id)
    cursor.execute(f"SELECT c.id, c.{campus} AS campus FROM campus c WHERE {scope} ORDER BY campus", parameters)
    campuses = cursor.fetchall()
    if campus_id and not campuses:
        abort(404, "That campus does not exist.")

    rating_columns = ", ".join(
        f"t.{prefix}_rating_{score} AS {metric}_{score}"
        for prefix, metric in (("course", "quality"), ("timeliness", "timeliness"))
        for score in range(1, 6)
    )
    cursor.execute(
        f"""SELECT t.submission_id AS form_id, t.quarter_id, c.id AS campus_id, c.{campus} AS campus,
                   CASE t.decision_status WHEN 'Accepted' THEN 'Approved' ELSE t.decision_status END AS status,
                   t.title AS training, t.venue, t.date_from, t.date_to,
                   CASE WHEN t.date_to >= t.date_from THEN DATEDIFF(t.date_to, t.date_from) + 1 END AS duration,
                   t.duration AS duration_weight, t.persons_trained AS num_persons_trained,
                   t.persons_trained_weighted AS weighted_trainees, t.trainees_surveyed AS num_trainees_surveyed,
                   NULL AS support_file_path,
                   (COALESCE(t.support_docs, '') <> '' OR COALESCE(t.drive_view_url, '') <> ''
                    OR EXISTS (SELECT 1 FROM submission_attachments a
                               WHERE a.submission_type = 'trainings' AND a.submission_id = t.submission_id)) AS attachment_available,
                   {rating_columns}
            FROM trainings t JOIN tbl_users u ON u.id = t.user_id JOIN campus c ON c.id = u.campus_id
            WHERE {scope} AND t.quarter_id = %s
            ORDER BY campus, t.date_from, t.submission_id""",
        (*parameters, quarter["id"]),
    )
    rows = cursor.fetchall()
    cursor.execute(
        f"""SELECT t.quarter_id, COUNT(*) AS approved
            FROM trainings t JOIN tbl_users u ON u.id = t.user_id JOIN campus c ON c.id = u.campus_id
            WHERE {scope} AND t.quarter_id <= %s AND t.decision_status = 'Accepted'
            GROUP BY t.quarter_id""",
        (*parameters, quarter["id"]),
    )
    counts = {row["quarter_id"]: row["approved"] for row in cursor.fetchall()}
    history = [
        {**item, "approved": counts.get(item["id"], 0)}
        for item in sorted(quarters, key=lambda item: item["id"])
        if item["id"] <= quarter["id"]
    ][-8:]
    effective_campus = campus_id if g.user["role"] == "Admin" else g.user["campus_id"]
    return report_response(quarter, effective_campus, campuses, rows, [], None, history)


@blueprint.get("/reports")
@authenticated
def reports():
    quarter_id = selected_id("quarter")
    campus_id = selected_id("campus")
    scope, parameters = campus_scope("f.campus_id")
    campus_filter = "" if campus_id is None else " AND f.campus_id = %s"
    if campus_id is not None:
        if g.user["role"] != "Admin" and campus_id != g.user["campus_id"]:
            abort(403)
        parameters = (*parameters, campus_id)

    rating_columns = ", ".join(
        f"{alias}.{column} AS {metric}_{score}"
        for alias, metric in (("r", "quality"), ("t", "timeliness"))
        for score, column in enumerate(RATING_COLUMNS, 1)
    )
    joins = """FROM a1_tbl_trainings a JOIN form_training l ON l.training_id = a.id
               JOIN tbl_forms f ON f.id = l.form_id"""
    with db().cursor() as cursor:
        options = quarter_options(cursor)
        if options and "label" in options[0]:
            return submission_training_report(cursor, options, quarter_id, campus_id)
        if not options:
            if quarter_id:
                abort(404, "That reporting quarter does not exist.")
            return report_response(None, campus_id, [], [], [], None, [])
        cursor.execute(
            "SELECT id, `year`, `quarter` FROM quarter"
            + (" WHERE id = %s" if quarter_id else " ORDER BY `year` DESC, `quarter` DESC LIMIT 1"),
            (quarter_id,) if quarter_id else (),
        )
        quarter = cursor.fetchone()
        if quarter_id and not quarter:
            abort(404, "That reporting quarter does not exist.")
        effective_campus = campus_id if g.user["role"] == "Admin" else g.user["campus_id"]
        if g.user["role"] == "Admin" and campus_id is None:
            cursor.execute("SELECT id, campus FROM campus ORDER BY campus")
        else:
            cursor.execute("SELECT id, campus FROM campus WHERE id = %s", (effective_campus,))
        campuses = cursor.fetchall()
        if campus_id and not campuses:
            abort(404, "That campus does not exist.")

        rows = []
        history = []
        monitoring = []
        if quarter:
            cursor.execute(
                f"""SELECT f.id AS form_id, f.campus_id, f.status, c.campus, a.training, a.venue,
                           a.date_from, a.date_to, a.duration, a.num_persons_trained, a.num_trainees_surveyed,
                           a.support_file_path, {rating_columns}
                    {joins}
                    JOIN campus c ON c.id = f.campus_id
                    LEFT JOIN a3_tbl_program_rate r ON r.id = a.id
                    LEFT JOIN a3a_tbl_program_rate_timeliness t ON t.id = a.id
                    WHERE {scope}{campus_filter} AND a.quarter_id = %s
                    ORDER BY c.campus, a.date_from, a.id""",
                (*parameters, quarter["id"]),
            )
            rows = list(cursor.fetchall())
            cursor.execute(
                f"""SELECT m.campus_id, c.campus, {", ".join(f"m.{column}" for column in MONITORING_COLUMNS)}
                    FROM monitoring m JOIN campus c ON c.id = m.campus_id
                    WHERE {scope.replace("f.campus_id", "m.campus_id")}{campus_filter.replace("f.campus_id", "m.campus_id")}
                      AND m.quarter_id = %s
                    ORDER BY c.campus""",
                (*parameters, quarter["id"]),
            )
            monitoring = list(cursor.fetchall())
            cursor.execute(
                f"""SELECT q.`year`, q.`quarter`, COUNT(f.id) AS approved
                    FROM quarter q LEFT JOIN (
                        SELECT a.quarter_id, f.id {joins}
                        WHERE {scope}{campus_filter} AND f.status = 'Approved'
                    ) f ON f.quarter_id = q.id
                    WHERE q.`year` < %s OR (q.`year` = %s AND q.`quarter` <= %s)
                    GROUP BY q.id, q.`year`, q.`quarter`
                    ORDER BY q.`year` DESC, q.`quarter` DESC LIMIT 8""",
                (*parameters, quarter["year"], quarter["year"], quarter["quarter"]),
            )
            history = list(reversed(cursor.fetchall()))

    reported_monitoring = [
        row for row in monitoring if any(row[column] is not None for column in MONITORING_COLUMNS)
    ]
    university_monitoring = None
    if reported_monitoring:
        university_monitoring = {
            "campus": "University-wide",
            "reported_campuses": len(reported_monitoring),
            **{
                column: (
                    sum(row[column] or 0 for row in reported_monitoring)
                    if any(row[column] is not None for row in reported_monitoring)
                    else None
                )
                for column in MONITORING_COLUMNS
                if column != "a6_1_utilization_rate_all_funds"
            },
            "a6_1_utilization_rate_all_funds": ratio(
                sum(row["a6_1_utilization_rate_all_funds"] or 0 for row in reported_monitoring),
                sum(row["a6_1_utilization_rate_all_funds"] is not None for row in reported_monitoring),
            ),
        }

    for row in rows:
        start, end = row["date_from"], row["date_to"]
        if start and end and end >= start:
            row["duration"] = (end - start).days + 1
        row["duration_weight"] = duration_weight(row["duration"])
        row["weighted_trainees"] = (
            row["duration_weight"] * row["num_persons_trained"]
            if row["duration_weight"] is not None and row["num_persons_trained"] is not None else None
        )
    return report_response(quarter, effective_campus, campuses, rows, monitoring, university_monitoring, history)


def report_response(quarter, effective_campus, campuses, rows, monitoring, university_monitoring, history):
    by_campus = {campus["id"]: [] for campus in campuses}
    for row in rows:
        by_campus[row["campus_id"]].append(row)
    return jsonify(
        quarter=quarter,
        scope=campuses[0]["campus"] if effective_campus and campuses else (
            "University-wide" if g.user["role"] == "Admin" else "Campus unassigned"
        ),
        totals=summarize(rows),
        campuses=[{**campus, **summarize(by_campus[campus["id"]])} for campus in campuses],
        activities=[] if request.args.get("summary") == "1" else [row for row in rows if row["status"] == "Approved"],
        monitoring=monitoring,
        university_monitoring=university_monitoring,
        history=history,
    )
