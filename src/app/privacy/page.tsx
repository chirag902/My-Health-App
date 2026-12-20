
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How MyHealthApp handles account, health-related, and device-local information.",
};



export default function PrivacyPolicyPage() {
  return (
    <main
      id="main-content"
      className="mx-auto w-full max-w-3xl space-y-8 px-4 py-12 sm:px-6"
    >
      <header className="space-y-3">
        <p className="text-sm font-medium text-muted-foreground">
          MyHealthApp
        </p>
        <h1 className="text-3xl font-bold tracking-tight">
          Privacy Policy
        </h1>
        
      </header>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">1. Scope and status</h2>
        <p>
          This draft describes data handling evidenced in the MyHealthApp
          source code. It is not a legal determination of compliance.
          
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">2. Information handled</h2>
        <ul className="list-disc space-y-2 pl-6">
          <li>
            <strong>Account and authentication:</strong> Firebase
            Authentication supports email/password and Google sign-in.
            Server-side ID-token verification uses Google’s public JWKS.
          </li>
          <li>
            <strong>Firestore records:</strong> per-user, owner-scoped records
            include habits, journal entries, motivation history, and diagnosis
            feedback. The configured Firestore location is asia-south2.
          </li>
          <li>
            <strong>Document and lab analyses:</strong> the app provides
            document/lab analysis features. Whether analysis outputs are
            persisted in Firestore is not established by the current rules
            file and must be confirmed before publication.
          </li>
          <li>
            <strong>Device-local information:</strong> health profile,
            consent flags, symptom history, language preference, and
            motivation history may be stored in this browser/device using
            localStorage or sessionStorage. This storage is device-local
            and is not synced by those storage mechanisms.
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">
          3. AI processing and data minimization
        </h2>
        <p>
          MyHealthApp sends information to the Groq API for symptom triage,
          document/lab analysis, motivation text, and grounded lab-test
          explanations.
        </p>
        <p>
          <strong>Test-insight browser search:</strong> the feature sends only
          the test name, high/low direction, and language to Groq’s
          browser_search. It does not send the measured value, reference range,
          patient name, or report text for this browser-search step.
        </p>
        <p>
          Groq’s own retention and training-use terms are not asserted here.
          Review its current policy:{" "}
          <a
            className="underline underline-offset-4"
            href="https://groq.com/privacy-policy/"
            target="_blank"
            rel="noreferrer"
          >
            Groq Privacy Policy
          </a>.
        </p>
        
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">4. Retention</h2>
        <p>
          Retention periods are not defined in the reviewed code. Firestore
          records remain until deleted by the user or through an applicable
          operational process; this statement must be refined after a
          retention schedule is adopted.
        </p>
       
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">
          5. Account and data deletion
        </h2>
        <p>
          The account screen initiates deletion from the client. It attempts
          to remove the user’s Firestore motivation, habits, journal, and
          diagnosisFeedback subcollections, then deletes the Firebase
          Authentication user. This process is not server-side guaranteed
          or atomic; a failure can leave deletion partially complete and
          the user may need to retry.
        </p>
        <p>
          Some health-related preferences/history are held in browser
          storage. Deleting an account in the app attempts to clear the
          known local keys in that browser, but this does not clear data
          from other devices, browser profiles, or independent backups.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">6. Security and access</h2>
        <p>
          Firestore rules restrict the described user subcollections to
          the authenticated owner. Authentication is managed by Firebase.
          Rate limiting uses IP and user-based controls; Upstash Redis is
          used when configured, otherwise the limiter falls back to
          per-instance memory, which is weaker in a multi-instance
          production deployment.
        </p>
      </section>

     
    </main>
  );
}
