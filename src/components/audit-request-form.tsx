"use client";

import { FormEvent, useState } from "react";
import type { AuditScanResult } from "@/lib/audit/types";
import styles from "./audit-request-form.module.css";

type ApiResponse = {
  status?: "completed";
  result?: AuditScanResult;
  error?: { message?: string };
};

export function AuditRequestForm() {
  const [url, setUrl] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState<AuditScanResult | null>(null);

  async function submitAuditRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setMessage(null);
    setResult(null);

    try {
      const response = await fetch("/api/audits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const result = (await response.json()) as ApiResponse;

      if (!response.ok) {
        setIsError(true);
        setMessage(result.error?.message ?? "We could not validate that website URL.");
        return;
      }

      setIsError(false);
      setResult(result.result ?? null);
      setMessage("Scan complete.");
    } catch {
      setIsError(true);
      setMessage("We could not reach the audit service. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={submitAuditRequest} noValidate>
      <label className={styles.label} htmlFor="website-url">
        Website URL
      </label>
      <div className={styles.controls}>
        <input
          id="website-url"
          className={styles.input}
          type="url"
          name="url"
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          placeholder="https://example.com"
          autoComplete="url"
          inputMode="url"
          required
          aria-describedby="url-help audit-status"
        />
        <button className={styles.button} type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Scanning…" : "Start audit"}
        </button>
      </div>
      <p id="url-help" className={styles.helpText}>
        Enter a public HTTP or HTTPS website. The scan checks one page, up to 25 links, accessibility rules, and mobile overflow.
      </p>
      {message ? (
        <p
          id="audit-status"
          className={isError ? styles.error : styles.success}
          role="status"
        >
          {message}
        </p>
      ) : null}
      {result ? <AuditResults result={result} /> : null}
    </form>
  );
}

function AuditResults({ result }: { result: AuditScanResult }) {
  return (
    <section className={styles.results} aria-labelledby="scan-results-title">
      <div className={styles.resultsHeader}>
        <h2 id="scan-results-title">Scan results</h2>
        <p>{result.durationMs} ms</p>
      </div>
      <dl className={styles.summary}>
        <div>
          <dt>Page title</dt>
          <dd>{result.pageTitle ?? "Unavailable"}</dd>
        </div>
        <div>
          <dt>HTTP status</dt>
          <dd>{result.httpStatus ?? "Unavailable"}</dd>
        </div>
        <div>
          <dt>Final URL</dt>
          <dd>{result.finalUrl}</dd>
        </div>
        <div>
          <dt>Mobile check</dt>
          <dd>
            {result.mobileCheck.completed
              ? `${result.mobileCheck.viewportWidth} × ${result.mobileCheck.viewportHeight}px viewport; ${result.mobileCheck.documentWidth}px document width`
              : "Could not complete"}
          </dd>
        </div>
      </dl>
      {result.findings.length === 0 ? (
        <p className={styles.noFindings}>
          No page, image, link, accessibility, or mobile-viewport findings were found within this limited scan.
        </p>
      ) : (
        <ul className={styles.findings}>
          {result.findings.map((finding) => (
            <li key={finding.id}>
              <strong>{finding.title}</strong>
              <span>{finding.evidence}</span>
              {finding.selector ? <code>{finding.selector}</code> : null}
              <code>{finding.affectedUrl}</code>
            </li>
          ))}
        </ul>
      )}
      <p className={styles.disclaimer}>
        Automated accessibility checks do not replace manual accessibility testing.
      </p>
    </section>
  );
}
