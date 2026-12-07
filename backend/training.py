from datetime import date
from decimal import Decimal, InvalidOperation

TRAINING_COLUMNS = (
    "training", "venue", "date_from", "date_to", "duration", "num_persons_trained",
    "weight_persons_trained", "num_trainees_surveyed", "num_clients_rate",
    "num_clients_timeliness", "remarks",
)
RATING_TABLES = {
    "rate": "a3_tbl_program_rate",
    "timeliness": "a3a_tbl_program_rate_timeliness",
}
RATING_COLUMNS = ("rating_1", "rating_2", "rating_3_good", "rating_4_better", "rating_5_best")
RATING_KEYS = tuple(f"{score}_{metric}" for metric in RATING_TABLES for score in range(1, 6))
ACTIVITY_FIELDS = {*TRAINING_COLUMNS, *RATING_KEYS, "quarter_id"}


def duration_weight(days):
    if not days or days < 1:
        return None
    if days == 1:
        return Decimal("1.00")
    if days == 2:
        return Decimal("1.25")
    return Decimal("1.50") if days <= 4 else Decimal("2.00")


def apply_submission_calculations(values):
    start, end = values["date_from"], values["date_to"]
    trainees = values["num_persons_trained"]
    if not start or not end or trainees is None or trainees < 1:
        raise ValueError("Enter both training dates and at least one trainee.")
    days = (end - start).days + 1
    weighted = trainees * duration_weight(days)
    if weighted > Decimal("99999999.99"):
        raise ValueError("Weighted trainee count is too large.")
    surveyed = values["num_trainees_surveyed"] or 0
    if surveyed > trainees:
        raise ValueError("Surveyed trainees cannot exceed the number trained.")
    if any((values[field] or 0) > surveyed for field in ("num_clients_rate", "num_clients_timeliness")):
        raise ValueError("Rating responses cannot exceed the number of trainees surveyed.")
    values.update(duration=days, weight_persons_trained=weighted)


def positive_integer(value, field, maximum=2**63 - 1):
    if type(value) not in (str, int) or not str(value).isascii() or not str(value).isdigit():
        raise ValueError(f"{field} must be a non-negative whole number.")
    number = int(value)
    if number > maximum:
        raise ValueError(f"{field} is too large.")
    return number


def training_values(details):
    if not isinstance(details, dict) or not details.keys() <= ACTIVITY_FIELDS:
        raise ValueError("Invalid training details.")
    values = {}
    for field in ("training", "venue", "remarks"):
        value = details.get(field) or None
        if value is not None and (not isinstance(value, str) or len(value) > (500 if field == "remarks" else 255)):
            raise ValueError(f"Invalid {field}.")
        values[field] = value.strip() or None if value else None
    if not values["training"]:
        raise ValueError("Enter a training title.")
    for field in ("date_from", "date_to"):
        value = details.get(field)
        values[field] = date.fromisoformat(value) if value else None
    if values["date_from"] and values["date_to"] and values["date_to"] < values["date_from"]:
        raise ValueError("The end date must be on or after the start date.")
    for field in ("duration", "num_persons_trained", "num_trainees_surveyed", "num_clients_rate", "num_clients_timeliness"):
        value = details.get(field)
        maximum = 2**31 - 1 if field == "num_clients_rate" else 2**63 - 1
        values[field] = None if value in (None, "") else positive_integer(value, field, maximum)
    value = details.get("weight_persons_trained")
    values["weight_persons_trained"] = None
    if value not in (None, ""):
        try:
            weight = Decimal(str(value))
            if not weight.is_finite() or not 0 <= weight <= Decimal("99999999.99") or weight != weight.quantize(Decimal(".01")):
                raise ValueError("Invalid weighted number of trainees.")
        except InvalidOperation as error:
            raise ValueError("Invalid weighted number of trainees.") from error
        values["weight_persons_trained"] = weight
    ratings = {key: positive_integer(details.get(key) or 0, key) for key in RATING_KEYS}
    return values, ratings


def insert_training(cursor, form_id, campus_id, quarter_id, values, ratings, path, training_id=None):
    fields = ("id", "quarter_id", "campus_id", *TRAINING_COLUMNS, "support_file_path")
    placeholders = ", ".join(["%s"] * len(fields))
    cursor.execute(
        f"INSERT INTO a1_tbl_trainings ({', '.join(fields)}) VALUES ({placeholders})",
        (training_id, quarter_id, campus_id, *(values[field] for field in TRAINING_COLUMNS), path),
    )
    training_id = training_id if training_id is not None else cursor.lastrowid
    for metric, table in RATING_TABLES.items():
        cursor.execute(
            f"INSERT INTO {table} (id, {', '.join(RATING_COLUMNS)}) VALUES (%s, %s, %s, %s, %s, %s)",
            (training_id, *(ratings[f"{score}_{metric}"] for score in range(1, 6))),
        )
    cursor.execute("INSERT INTO form_training (form_id, training_id) VALUES (%s, %s)", (form_id, training_id))
