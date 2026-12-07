import styles from "./page.module.css";
import { AuditRequestForm } from "@/components/audit-request-form";

export default function Home() {
  return (
    <div className={styles.page}>
      <main className={styles.main}>
        <p className={styles.eyebrow}>Website QA Auditor</p>
        <section className={styles.hero} aria-labelledby="page-title">
          <h1 id="page-title">Find website issues before your visitors do.</h1>
          <p>
            A focused QA audit for broken resources, accessibility concerns, and
            mobile-view issues—with recommendations tied to real test evidence.
          </p>
        </section>
        <AuditRequestForm />
        <section className={styles.status} aria-label="Project status">
          <span className={styles.statusDot} aria-hidden="true" />
          <div>
            <h2>Foundation ready</h2>
            <p>URL validation is ready; deterministic browser scans are next.</p>
          </div>
        </section>
      </main>
    </div>
  );
}
