
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms of Use",
  description: "Draft terms for using MyHealthApp.",
};



export default function TermsPage() {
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
          Terms of Use
        </h1>
        
      </header>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">1. Acceptance and operator</h2>
        <p>
          These draft terms describe proposed conditions for using
          MyHealthApp. They are not final or legally approved.
         
        </p>
        
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">2. App features</h2>
        <p>
          MyHealthApp includes AI-assisted symptom triage, document/lab
          analysis, grounded explanations of laboratory tests, journaling,
          habit tracking, and motivational text. Some AI features process
          submitted information through the Groq API. Features and
          availability may change.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">
          3. Health and medical limitations
        </h2>
        <p>
         Do not treat generated outputs as a diagnosis or substitute for professional care
          unless the operator has specifically reviewed and approved
          a different intended use.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">4. User responsibilities</h2>
        <p>
          Users should provide information they are authorized to submit,
          protect their sign-in credentials, and use the app lawfully.
          
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">5. Accounts and deletion</h2>
        <p>
          Firebase Authentication provides email/password and Google
          sign-in. The account interface offers a user-triggered deletion
          process for the Firebase Authentication account and named
          Firestore subcollections. The process is not atomic or guaranteed
          server-side; deletion may partially complete if an operation
          fails, and a retry may be necessary.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">
          6. Privacy and third-party services
        </h2>
        <p>
          Use of the app is also subject to the MyHealthApp Privacy Policy.
          The app uses Firebase services and the Groq API as described in
          that policy. 
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">
          7. Disclaimers, liability, and dispute terms
        </h2>
        <p>
          Qualified legal review is required for warranty
          disclaimers, limitation of liability, indemnity (if applicable),
          governing law, jurisdiction, dispute resolution, termination,
          and any mandatory consumer protections. No such legal position
          is asserted in this draft.
        </p>
      </section>


    </main>
  );
}
