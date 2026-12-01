export const passwordRequirements = "Use 12 to 128 characters with an uppercase letter, a lowercase letter, a number, and a symbol.";

export const passwordChecks = [
  { label: "12 to 128 characters", passes: (password: string) => {
    const length = Array.from(password).length;
    return length >= 12 && length <= 128;
  } },
  { label: "An uppercase letter (A–Z)", passes: (password: string) => /[A-Z]/.test(password) },
  { label: "A lowercase letter (a–z)", passes: (password: string) => /[a-z]/.test(password) },
  { label: "A number (0–9)", passes: (password: string) => /[0-9]/.test(password) },
  { label: "A symbol (such as !, #, or ?)", passes: (password: string) => /[!-/:-@[-`{-~]/.test(password) },
];

export function isStrongPassword(password: string) {
  return passwordChecks.every(({ passes }) => passes(password));
}
