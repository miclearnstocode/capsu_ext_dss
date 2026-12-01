"use client";

import { useState } from "react";
import { Eye, EyeOff, LockKeyhole } from "lucide-react";

export default function PasswordInput({ className }: { className: string }) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;

  return (
    <div className="relative">
      <LockKeyhole aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-slate-500" />
      <input
        className={`${className} pr-12`}
        id="password"
        name="password"
        type={visible ? "text" : "password"}
        autoComplete="current-password"
        placeholder="Enter your password"
        required
      />
      <button
        type="button"
        aria-label={visible ? "Hide password" : "Show password"}
        aria-controls="password"
        onClick={() => setVisible(!visible)}
        className="absolute inset-y-1 right-1 grid w-10 cursor-pointer place-items-center rounded-lg text-slate-600 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-teal-700"
      >
        <Icon aria-hidden="true" className="size-[18px]" />
      </button>
    </div>
  );
}
