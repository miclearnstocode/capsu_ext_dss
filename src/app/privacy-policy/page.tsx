import type { Metadata } from "next";
import PolicyPage from "../auth/policy-page";

export const metadata: Metadata = { title: "Privacy Policy | CAPSU Extension Services" };

export default function PrivacyPolicy() {
  return (
    <PolicyPage title="Privacy Policy">
      <p>This notice describes how the Capiz State University Extension Services Decision Support System handles information used to submit, review, and report on extension activities.</p>
      <section>
        <h2>Information the system uses</h2>
        <p>The system stores account details such as your name, email address, campus assignment, and role. It also stores submission details, supporting PDFs, review decisions, evaluator messages, and review timestamps. Passwords are stored as hashes.</p>
      </section>
      <section>
        <h2>How information is used and accessed</h2>
        <p>Account details support sign-in and role-based access. Submission records are used for review, staff notifications, and reporting. Evaluators and administrators can access submission information as their roles allow. Supporting PDFs uploaded through the system are stored in the configured Google Drive folder.</p>
      </section>
      <section>
        <h2>Session cookies and sign-in security</h2>
        <p>A session cookie keeps you signed in. The system also uses sign-in attempt information, including an IP address where available, to limit repeated sign-in attempts.</p>
      </section>
      <section>
        <h2>Privacy questions and requests</h2>
        <p>For questions about personal information or requests to access or correct it, contact the university Data Protection Officer at <a href="mailto:dpo@capsu.edu.ph">dpo@capsu.edu.ph</a>.</p>
        <p className="mt-2"><a href="https://www.capsu.edu.ph/privacy-policy/">Capiz State University Privacy Policy</a></p>
      </section>
    </PolicyPage>
  );
}
