export type SubmissionQuarter = { id: number; label: string };

export function quarterLabel(quarters: SubmissionQuarter[], id: unknown) {
  return quarters.find((quarter) => quarter.id === id)?.label ?? "Unassigned";
}

export default function QuarterSelect({
  quarters, value, onChange, required = false, includeUnassigned = false,
}: {
  quarters: SubmissionQuarter[];
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  includeUnassigned?: boolean;
}) {
  return (
    <select
      name="quarter_id"
      required={required}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="select select-bordered w-full"
    >
      <option value="">{required ? "Select a quarter" : "All quarters"}</option>
      {includeUnassigned && <option value="unassigned">Unassigned</option>}
      {quarters.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
    </select>
  );
}
