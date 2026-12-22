import type { Metadata } from "next";
import EvaluatorWorkspace from "./workspace";

export const metadata: Metadata = { title: "Evaluator Accounts" };

export default function EvaluatorsPage() {
  return <EvaluatorWorkspace />;
}
