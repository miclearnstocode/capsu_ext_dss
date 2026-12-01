import type { ReactNode } from "react";

export default function Subheading({ children }: { children: ReactNode }) {
  return <div className="workspace-form-description">{children}</div>;
}
