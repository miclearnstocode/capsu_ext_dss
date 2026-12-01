"use client";

import { useState } from "react";
import { Check, Circle } from "lucide-react";
import { passwordChecks } from "./password-policy";
import PasswordInput from "./password-input";

const labelClassName = "mb-2 block text-sm font-semibold text-slate-800";

export default function RegistrationPasswords({ className }: { className: string }) {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const met = passwordChecks.map(({ passes }) => passes(password));
  const completed = met.filter(Boolean).length;
  const matches = password === confirmation;

  return (
    <>
      <div>
        <label htmlFor="password" className={labelClassName}>Password</label>
        <PasswordInput
          className={className}
          autoComplete="new-password"
          onValueChange={setPassword}
          describedBy="password-requirements"
        />
        <ul id="password-requirements" aria-label="Password requirements" className="mt-3 space-y-1.5 text-sm">
          {passwordChecks.map(({ label }, index) => {
            const passed = met[index];
            const Icon = passed ? Check : Circle;
            return (
              <li key={label} className={`flex items-center gap-2 ${passed ? "text-teal-800" : "text-slate-600"}`}>
                <Icon aria-hidden="true" className="size-3.5 shrink-0" />
                <span className="sr-only">{passed ? "Met: " : "Not met: "}</span>
                {label}
              </li>
            );
          })}
        </ul>
        <p className="sr-only" aria-live="polite">{completed} of {passwordChecks.length} password requirements met.</p>
      </div>
      <div>
        <label htmlFor="confirm-password" className={labelClassName}>Confirm password</label>
        <PasswordInput
          className={className}
          name="confirm-password"
          autoComplete="new-password"
          onValueChange={setConfirmation}
          describedBy="password-confirmation"
          invalid={confirmation.length > 0 && !matches}
          placeholder="Re-enter your password"
        />
        <p id="password-confirmation" aria-live="polite" className={`mt-2 text-sm ${matches ? "text-teal-800" : "text-red-800"}`}>
          {confirmation && (matches ? "Passwords match." : "Passwords do not match.")}
        </p>
      </div>
    </>
  );
}
