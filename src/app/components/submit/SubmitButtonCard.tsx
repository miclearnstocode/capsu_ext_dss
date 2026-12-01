import { FileText } from "lucide-react";

export default function SubmitButtonCard({ title, value, selected, onClick }: {
  title: string;
  value: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`workspace-panel flex min-h-32 cursor-pointer items-start gap-3 p-4 text-left transition-colors hover:border-blue-300 ${selected ? "ring-2 ring-blue-500" : ""}`}
    >
      <span className={`grid size-11 shrink-0 place-items-center rounded-full ${selected ? "bg-blue-600 text-white" : "bg-blue-100 text-blue-700"}`}>
        <FileText aria-hidden="true" className="size-5" />
      </span>
      <span className="min-w-0">
        <span className="block text-lg font-semibold tracking-tight text-[#10163e]">{title}</span>
        <span className="mt-1 block whitespace-pre-line [overflow-wrap:anywhere] text-sm leading-relaxed text-[#515d82]">{value}</span>
      </span>
    </button>
  );
}
