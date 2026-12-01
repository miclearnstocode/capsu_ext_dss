'use client';

import PageHeading from "../components/page-heading";
import { useEffect, useState } from 'react';
import { api, attachmentUrl, type Campus, type Profile } from "@/lib/flask-api/client";


type TrainingActivity = {
    id: number;
    created_at: string;
    quarter_id: number;
    campus_id: number;
    training: string;
    venue: string;
    date_from: string;
    date_to: string;
    duration: number;
    num_persons_trained: number;
    weight_persons_trained: number;
    num_trainees_surveyed: number;
    num_clients_rate: number;
    num_clients_timeliness: number;
    remarks: string | null;
    support_file_path: string | null;
    submitted_by: string;
    "5_rate": number;
    "4_rate": number;
    "3_rate": number;
    "2_rate": number;
    "1_rate": number;
    "5_timeliness": number;
    "4_timeliness": number;
    "3_timeliness": number;
    "2_timeliness": number;
    "1_timeliness": number;
    form_id: number;
};

const FORM_OPTIONS = [
    { label: 'A1 A2 A3', value: 'A1 A2 A3' },
    { label: 'A2', value: 'A2' },
    { label: 'A3', value: 'A3' },
];

export default function Page() {
    const [profile, setProfile] = useState<Profile | null>(null);
    const [selectedForm, setSelectedForm] = useState("A1 A2 A3");
    const [activities, setActivities] = useState<TrainingActivity[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [campuses, setCampuses] = useState<Campus[]>([]);
    const [selectedCampusId, setSelectedCampusId] = useState<number | null>(null);
    const role = profile?.role;
    const campusId = role === "Admin" ? selectedCampusId : profile?.campus_id;

    useEffect(() => {
        let active = true;
        async function loadProfile() {
            try {
                const current = await api<Profile>("/profile");
                if (!active) return;
                setProfile(current);
                if (current.role === "Admin") {
                    const options = await api<Campus[]>("/campuses");
                    if (!active) return;
                    setCampuses(options);
                    setSelectedCampusId(options[0]?.id ?? null);
                }
            } catch (error) {
                if (active) setError(error instanceof Error ? error.message : "Unable to load campuses.");
            }
        }
        loadProfile();
        return () => { active = false; };
    }, []);

    useEffect(() => {
        setActivities([]);
        setLoading(false);
        if (!campusId || selectedForm !== "A1 A2 A3") return;
        let active = true;
        setLoading(true);
        setError("");
        api<TrainingActivity[]>(`/records?campus=${campusId}`)
            .then((records) => { if (active) setActivities(records); })
            .catch((error) => { if (active) setError(error.message); })
            .finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, [campusId, selectedForm]);

    return (
        <div>
            <PageHeading title="View Records" description="Browse approved extension records by form and campus." />
            {error && <p role="alert" className="workspace-error mb-4">{error}</p>}
            <div className="workspace-panel mb-4 flex flex-wrap items-end gap-4 p-4">
            <div className="min-w-44 max-w-full flex-1 sm:flex-none">
                <label htmlFor="form-select" className="mb-2 block text-sm font-semibold">Form</label>
                <select
                    id="form-select"
                    value={selectedForm}
                    onChange={e => setSelectedForm(e.target.value)}
                    className="select select-bordered"
                >
                    {FORM_OPTIONS.map(opt => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                </select>
            </div>

            {role === 'Admin' && (
                <div className="min-w-44 max-w-full flex-1 sm:flex-none">
                    <label htmlFor="campus-select" className="mb-2 block text-sm font-semibold">Campus</label>
                    <select
                        id="campus-select"
                        value={selectedCampusId ?? ''}
                        onChange={e => setSelectedCampusId(Number(e.target.value))}
                        className="select select-bordered"
                    >
                        {campuses.map(campus => (
                            <option key={campus.id} value={campus.id}>{campus.campus}</option>
                        ))}
                    </select>
                </div>
            )}
            </div>

            {(role === 'Staff' || role === 'Admin') && (
                <section className="workspace-panel">
                    <h2 className="p-4 text-lg font-semibold tracking-tight">
                        {role === 'Staff' ? 'My Campus Accepted Training Activities' : 'Accepted Training Activities for Selected Campus'}
                    </h2>
                    {loading ? (
                        <p className="workspace-status">Loading records…</p>
                    ) : (
                        <div className="workspace-table-frame" tabIndex={0} role="region" aria-label="Approved training records">
                        <table className="workspace-table">
                            <thead>
                                <tr>
                                    <th>Form ID</th>
                                    <th>Created At</th>
                                    <th>Training</th>
                                    <th>Venue</th>
                                    <th>Date From</th>
                                    <th>Date To</th>
                                    <th>Duration</th>
                                    <th># Persons Trained</th>
                                    <th>Weight Persons Trained</th>
                                    <th># Trainees Surveyed</th>
                                    <th># Clients Rate</th>
                                    <th># Clients Timeliness</th>
                                    <th>Remarks</th>
                                    <th>Submitted By</th>
                                    <th>5 Rate</th>
                                    <th>4 Rate</th>
                                    <th>3 Rate</th>
                                    <th>2 Rate</th>
                                    <th>1 Rate</th>
                                    <th>5 Timeliness</th>
                                    <th>4 Timeliness</th>
                                    <th>3 Timeliness</th>
                                    <th>2 Timeliness</th>
                                    <th>1 Timeliness</th>
                                    <th>Supporting Document</th>
                                    {/* Add more columns as needed */}
                                </tr>
                            </thead>
                            <tbody>
                                {activities.length === 0 ? (
                                    <tr>
                                        <td className="text-center" colSpan={25}>No records found.</td>
                                    </tr>
                                ) : (
                                    activities.map(activity => (
                                        <tr key={activity.id}>
                                            <td>{activity.form_id}</td>
                                            <td>
                                                {new Date(activity.created_at).toLocaleString('en-US', {
                                                    hour: 'numeric',
                                                    minute: '2-digit',
                                                    hour12: true,
                                                    month: 'long',
                                                    day: 'numeric',
                                                    year: 'numeric'
                                                })}
                                            </td>
                                            <td>{activity.training}</td>
                                            <td>{activity.venue}</td>
                                            <td>
                                                {activity.date_from
                                                    ? new Date(activity.date_from).toLocaleDateString('en-US', {
                                                        month: 'long',
                                                        day: 'numeric',
                                                        year: 'numeric'
                                                    })
                                                    : ''}
                                            </td>
                                            <td>
                                                {activity.date_to
                                                    ? new Date(activity.date_to).toLocaleDateString('en-US', {
                                                        month: 'long',
                                                        day: 'numeric',
                                                        year: 'numeric'
                                                    })
                                                    : ''}
                                            </td>
                                            <td>{activity.duration}</td>
                                            <td>{activity.num_persons_trained}</td>
                                            <td>{activity.weight_persons_trained}</td>
                                            <td>{activity.num_trainees_surveyed}</td>
                                            <td>{activity.num_clients_rate}</td>
                                            <td>{activity.num_clients_timeliness}</td>
                                            <td>{activity.remarks}</td>
                                            <td>{activity.submitted_by}</td>
                                            <td>{activity["5_rate"]}</td>
                                            <td>{activity["4_rate"]}</td>
                                            <td>{activity["3_rate"]}</td>
                                            <td>{activity["2_rate"]}</td>
                                            <td>{activity["1_rate"]}</td>
                                            <td>{activity["5_timeliness"]}</td>
                                            <td>{activity["4_timeliness"]}</td>
                                            <td>{activity["3_timeliness"]}</td>
                                            <td>{activity["2_timeliness"]}</td>
                                            <td>{activity["1_timeliness"]}</td>
                                            <td>
                                                {activity.support_file_path ? (
                                                  <>
                                                    <a
                                                    href={attachmentUrl(activity.support_file_path)}
                                                    download
                                                    target="_blank"
                                                    className="btn btn-sm btn-outline text-xs"

                                                    >
                                                    View Document
                                                     </a>
                                                </>
                                                ) : (
                                                    <span className="text-gray-400">No file</span>
                                                )}
                                            </td>
                                            {/* Add more columns as needed */}
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                        </div>
                    )}
                </section>
            )}
        </div>
    );
}