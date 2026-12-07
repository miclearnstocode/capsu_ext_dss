import { FileText } from "lucide-react";

export default function SubmitButtonCard({ title, value, onClick, disabled }: {
  title: string;
  value: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-haspopup={disabled ? undefined : "dialog"}
      onClick={onClick}
      disabled={disabled}
      className="group workspace-panel flex min-h-32 cursor-pointer items-start gap-3 p-4 text-left transition-colors enabled:hover:border-blue-300 disabled:cursor-not-allowed disabled:opacity-55"
    >
      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-blue-100 text-blue-700 group-enabled:group-hover:bg-blue-600 group-enabled:group-hover:text-white">
        <FileText aria-hidden="true" className="size-5" />
      </span>
      <span className="min-w-0">
        <span className="block text-lg font-semibold tracking-tight text-[#10163e]">{title}</span>
        {disabled && <span className="block text-xs text-slate-600">Unavailable</span>}
        <span className="mt-1 block whitespace-pre-line [overflow-wrap:anywhere] text-sm leading-relaxed text-[#515d82]">{value}</span>
      </span>
    </button>
  );
}
