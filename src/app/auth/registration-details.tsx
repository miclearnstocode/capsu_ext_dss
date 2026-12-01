export type RegistrationCampus = { id: string; campus: string };

const fieldClassName = "mt-2 h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-base font-normal text-slate-950 outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20";
const labelClassName = "block text-sm font-semibold text-slate-800";

export default function RegistrationDetails({ campuses }: { campuses: RegistrationCampus[] | null }) {
  return (
    <fieldset className="space-y-4">
      <legend className="mb-3 text-sm font-semibold text-slate-950">Profile details</legend>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={labelClassName}>
          First name
          <input className={fieldClassName} name="first_name" autoComplete="given-name" maxLength={255} required />
        </label>
        <label className={labelClassName}>
          Last name
          <input className={fieldClassName} name="last_name" autoComplete="family-name" maxLength={255} required />
        </label>
        <label className={labelClassName}>
          Middle name <span className="font-normal text-slate-500">(optional)</span>
          <input className={fieldClassName} name="middle_name" autoComplete="additional-name" maxLength={255} />
        </label>
        <label className={labelClassName}>
          Position <span className="font-normal text-slate-500">(optional)</span>
          <input className={fieldClassName} name="position" autoComplete="organization-title" maxLength={255} />
        </label>
      </div>
      <label className={labelClassName}>
        Campus <span className="font-normal text-slate-500">(optional)</span>
        <select
          className={fieldClassName}
          name="requested_campus_id"
          aria-describedby="campus-request"
          defaultValue=""
          disabled={!campuses?.length}
        >
          <option value="">Select a campus</option>
          {campuses?.map(({ id, campus }) => <option key={id} value={id}>{campus}</option>)}
        </select>
      </label>
      <div className="flex items-center gap-2 text-sm">
        <span className="font-semibold text-slate-800">Account role</span>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">Staff</span>
      </div>
      <p id="campus-request" className="text-sm leading-relaxed text-slate-600">
        {campuses === null
          ? "The campus list is unavailable. You can register and have a campus assigned later."
          : campuses.length === 0
            ? "No campuses are configured yet. You can register and have a campus assigned later."
            : "An administrator must approve access to your requested campus."}
      </p>
    </fieldset>
  );
}
