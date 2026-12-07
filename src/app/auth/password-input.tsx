"use client";

import { useState } from "react";
import { Eye, EyeOff, LockKeyhole } from "lucide-react";

export default function PasswordInput({
  className,
  name = "password",
  autoComplete,
  onValueChange,
  invalid,
  describedBy,
  minLength,
  maxLength,
  visibilityLabel = "password",
  placeholder = "Enter your password",
}: {
  className: string;
  name?: string;
  autoComplete: "current-password" | "new-password";
  onValueChange?: (value: string) => void;
  invalid?: boolean;
  describedBy?: string;
  minLength?: number;
  maxLength?: number;
  visibilityLabel?: string;
  placeholder?: string;
}) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;

  return (
    <div className="relative">
      <LockKeyhole aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-slate-500" />
      <input
        className={`${className} pr-12`}
        id={name}
        name={name}
        type={visible ? "text" : "password"}
        autoComplete={autoComplete}
        onChange={(event) => onValueChange?.(event.target.value)}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        placeholder={placeholder}
        minLength={minLength}
        maxLength={maxLength}
        required
      />
      <button
        type="button"
        aria-label={`${visible ? "Hide" : "Show"} ${visibilityLabel}`}
        aria-controls={name}
        onClick={() => setVisible((current) => !current)}
        className="absolute inset-y-1 right-1 grid w-10 cursor-pointer place-items-center rounded-lg text-slate-600 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-blue-700"
      >
        <Icon aria-hidden="true" className="size-[18px]" />
      </button>
    </div>
  );
}
