'use client';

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
        <div className="p-6">
            {error && <p role="alert">{error}</p>}
            <div className="mb-4">
                <label htmlFor="form-select" className="mr-2 font-semibold">Select Form:</label>
                <select
                    id="form-select"
                    value={selectedForm}
                    onChange={e => setSelectedForm(e.target.value)}
                    className="border px-2 py-1 rounded"
                >
                    {FORM_OPTIONS.map(opt => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                </select>
            </div>

            {role === 'Admin' && (
                <div className="mb-4">
                    <label htmlFor="campus-select" className="mr-2 font-semibold">Select Campus:</label>
                    <select
                        id="campus-select"
                        value={selectedCampusId ?? ''}
                        onChange={e => setSelectedCampusId(Number(e.target.value))}
                        className="border px-2 py-1 rounded"
                    >
                        {campuses.map(campus => (
                            <option key={campus.id} value={campus.id}>{campus.campus}</option>
                        ))}
                    </select>
                </div>
            )}

            {(role === 'Staff' || role === 'Admin') && (
                <div>
                    <h2 className="text-lg font-bold mb-2">
                        {role === 'Staff' ? 'My Campus Accepted Training Activities' : 'Accepted Training Activities for Selected Campus'}
                    </h2>
                    {loading ? (
                        <div>Loading...</div>
                    ) : (
                        <table className="min-w-full border">
                            <thead>
                                <tr>
                                    <th className="border px-2 py-1">Form_ID</th>
                                    <th className="border px-2 py-1">Created At</th>
                                    <th className="border px-2 py-1">Training</th>
                                    <th className="border px-2 py-1">Venue</th>
                                    <th className="border px-2 py-1">Date From</th>
                                    <th className="border px-2 py-1">Date To</th>
                                    <th className="border px-2 py-1">Duration</th>
                                    <th className="border px-2 py-1"># Persons Trained</th>
                                    <th className="border px-2 py-1">Weight Persons Trained</th>
                                    <th className="border px-2 py-1"># Trainees Surveyed</th>
                                    <th className="border px-2 py-1"># Clients Rate</th>
                                    <th className="border px-2 py-1"># Clients Timeliness</th>
                                    <th className="border px-2 py-1">Remarks</th>
                                    <th className="border px-2 py-1">Submitted By</th>
                                    <th className="border px-2 py-1">5 Rate</th>
                                    <th className="border px-2 py-1">4 Rate</th>
                                    <th className="border px-2 py-1">3 Rate</th>
                                    <th className="border px-2 py-1">2 Rate</th>
                                    <th className="border px-2 py-1">1 Rate</th>
                                    <th className="border px-2 py-1">5 Timeliness</th>
                                    <th className="border px-2 py-1">4 Timeliness</th>
                                    <th className="border px-2 py-1">3 Timeliness</th>
                                    <th className="border px-2 py-1">2 Timeliness</th>
                                    <th className="border px-2 py-1">1 Timeliness</th>
                                    <th className="border px-2 py-1">Supporting Document</th>
                                    {/* Add more columns as needed */}
                                </tr>
                            </thead>
                            <tbody>
                                {activities.length === 0 ? (
                                    <tr>
                                        <td className="border px-2 py-1 text-center" colSpan={4}>No records found.</td>
                                    </tr>
                                ) : (
                                    activities.map(activity => (
                                        <tr key={activity.id}>
                                            <td className="border px-2 py-1">{activity.form_id}</td>
                                            <td className="border px-2 py-1">
                                                {new Date(activity.created_at).toLocaleString('en-US', {
                                                    hour: 'numeric',
                                                    minute: '2-digit',
                                                    hour12: true,
                                                    month: 'long',
                                                    day: 'numeric',
                                                    year: 'numeric'
                                                })}
                                            </td>
                                            <td className="border px-2 py-1">{activity.training}</td>
                                            <td className="border px-2 py-1">{activity.venue}</td>
                                            <td className="border px-2 py-1">
                                                {activity.date_from
                                                    ? new Date(activity.date_from).toLocaleDateString('en-US', {
                                                        month: 'long',
                                                        day: 'numeric',
                                                        year: 'numeric'
                                                    })
                                                    : ''}
                                            </td>
                                            <td className="border px-2 py-1">
                                                {activity.date_to
                                                    ? new Date(activity.date_to).toLocaleDateString('en-US', {
                                                        month: 'long',
                                                        day: 'numeric',
                                                        year: 'numeric'
                                                    })
                                                    : ''}
                                            </td>
                                            <td className="border px-2 py-1">{activity.duration}</td>
                                            <td className="border px-2 py-1">{activity.num_persons_trained}</td>
                                            <td className="border px-2 py-1">{activity.weight_persons_trained}</td>
                                            <td className="border px-2 py-1">{activity.num_trainees_surveyed}</td>
                                            <td className="border px-2 py-1">{activity.num_clients_rate}</td>
                                            <td className="border px-2 py-1">{activity.num_clients_timeliness}</td>
                                            <td className="border px-2 py-1">{activity.remarks}</td>
                                            <td className="border px-2 py-1">{activity.submitted_by}</td>
                                            <td className="border px-2 py-1">{activity["5_rate"]}</td>
                                            <td className="border px-2 py-1">{activity["4_rate"]}</td>
                                            <td className="border px-2 py-1">{activity["3_rate"]}</td>
                                            <td className="border px-2 py-1">{activity["2_rate"]}</td>
                                            <td className="border px-2 py-1">{activity["1_rate"]}</td>
                                            <td className="border px-2 py-1">{activity["5_timeliness"]}</td>
                                            <td className="border px-2 py-1">{activity["4_timeliness"]}</td>
                                            <td className="border px-2 py-1">{activity["3_timeliness"]}</td>
                                            <td className="border px-2 py-1">{activity["2_timeliness"]}</td>
                                            <td className="border px-2 py-1">{activity["1_timeliness"]}</td>
                                            <td className="border px-2 py-1">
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
                    )}
                </div>
            )}
        </div>
    );
}