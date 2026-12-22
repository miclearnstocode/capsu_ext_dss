import type { Metadata } from "next";
import EvaluatorDashboard from "./dashboard";

export const metadata: Metadata = {
  title: "Evaluator Dashboard",
};

export default function EvaluatorPage() {
  return <EvaluatorDashboard />;
}
