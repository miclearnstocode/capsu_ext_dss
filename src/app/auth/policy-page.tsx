import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function PolicyPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      <Link href="/login" className="mb-5 inline-flex items-center gap-2 rounded text-sm font-semibold text-blue-800 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700">
        <ArrowLeft aria-hidden="true" size={16} /> Back to sign in
      </Link>
      <article className="overflow-hidden rounded-[1.75rem] border border-[#e4eafa] bg-white shadow-[0_24px_75px_-40px_#28469c]">
        <header className="bg-[#182a63] px-6 py-7 text-white sm:px-10">
          <p className="text-sm text-blue-100">CAPSU Extension Services</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
        </header>
        <div className="space-y-6 px-6 py-7 text-sm leading-relaxed text-slate-700 sm:px-10 sm:text-base [&_h2]:mb-1.5 [&_h2]:font-semibold [&_h2]:text-slate-950 [&_a]:font-semibold [&_a]:text-blue-800 [&_a]:underline [&_a]:underline-offset-4">
          {children}
        </div>
      </article>
    </div>
  );
}
