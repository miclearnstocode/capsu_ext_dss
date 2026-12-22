import type { User } from "@/lib/flask-api/client";

export type RegistrationCampus = { id: string; campus: string };

const registrationRoles = ["Staff", "Extension Chair", "Implementer"] satisfies User["role"][];
const fieldClassName = "mt-1.5 h-[3.25rem] w-full rounded-[1.25rem] border border-[#c7d6eb] bg-white px-4 text-base font-normal text-slate-950 shadow-sm outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20";
const labelClassName = "block text-base font-semibold text-slate-950";

export default function RegistrationDetails({ campuses }: { campuses: RegistrationCampus[] | null }) {
  return (
    <fieldset className="space-y-4">
      <legend className="mb-3 text-sm font-semibold text-slate-950">Account details</legend>
      <label className={labelClassName}>
        Campus
        <select
          className={fieldClassName}
          name="requested_campus_id"
          aria-describedby={!campuses?.length ? "campus-status" : undefined}
          defaultValue=""
          disabled={!campuses?.length}
          required
        >
          <option value="" disabled>Select a campus</option>
          {campuses?.map(({ id, campus }) => <option key={id} value={id}>{campus}</option>)}
        </select>
      </label>
      {!campuses?.length && (
        <p id="campus-status" className="text-sm leading-relaxed text-slate-600">
          {campuses === null
            ? "The campus list is unavailable. Reload the page to try again."
            : "No campuses are configured yet. Contact an administrator to register."}
        </p>
      )}
      <label className={labelClassName}>
        Account role
        <select className={fieldClassName} name="requested_role" defaultValue="Staff" required>
          {registrationRoles.map((role) => <option key={role} value={role}>{role}</option>)}
        </select>
      </label>
    </fieldset>
  );
}
