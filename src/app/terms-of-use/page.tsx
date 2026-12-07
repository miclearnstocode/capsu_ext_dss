import type { Metadata } from "next";
import Link from "next/link";
import PolicyPage from "../auth/policy-page";

export const metadata: Metadata = { title: "Terms of Use | CAPSU Extension Services" };

export default function TermsOfUse() {
  return (
    <PolicyPage title="Terms of Use">
      <section>
        <h2>Authorized use</h2>
        <p>Use the Extension Services Decision Support System for university extension work within your assigned role. Staff submit records, evaluators review submissions, and administrators manage access and monitor activity.</p>
      </section>
      <section>
        <h2>Account responsibility</h2>
        <p>Use your own account, keep your password private, and sign out when you finish on a shared device. Report suspected account misuse to your system administrator.</p>
      </section>
      <section>
        <h2>Submissions and reviews</h2>
        <p>Enter accurate information for the appropriate reporting quarter. Upload only supporting documents you are authorized to share. Keep review decisions and messages relevant to the submission.</p>
      </section>
      <section>
        <h2>Confidentiality and system access</h2>
        <p>Handle records and attachments according to your university responsibilities. Do not share restricted records outside authorized channels, access another account, bypass permissions, or interfere with the system.</p>
      </section>
      <p>Read the <Link href="/privacy-policy">Privacy Policy</Link> for details about how the system handles information.</p>
    </PolicyPage>
  );
}
