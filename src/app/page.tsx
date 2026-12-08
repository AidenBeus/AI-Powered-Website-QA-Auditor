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
            mobile layout issues—with deterministic test evidence.
          </p>
        </section>
        <AuditRequestForm />
        <section className={styles.status} aria-label="Project status">
          <span className={styles.statusDot} aria-hidden="true" />
          <div>
            <h2>MVP scanner ready</h2>
            <p>Scan public pages for load, link, image, accessibility, and mobile-overflow issues.</p>
          </div>
        </section>
      </main>
    </div>
  );
}
