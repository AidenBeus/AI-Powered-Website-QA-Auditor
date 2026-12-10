"use client";

import { FormEvent, useState } from "react";
import type { AuditScanResult } from "@/lib/audit/types";
import type { AuditAiAnalysis } from "@/lib/ai/analysis-contract";
import styles from "./audit-request-form.module.css";

type ApiResponse = {
  status?: "completed";
  result?: AuditScanResult;
  aiAnalysis?: AuditAiAnalysis;
  aiAnalysisError?: string;
  error?: { message?: string };
};

export function AuditRequestForm() {
  const [url, setUrl] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState<AuditScanResult | null>(null);
  const [aiAnalysis, setAiAnalysis] = useState<AuditAiAnalysis | null>(null);
  const [aiAnalysisError, setAiAnalysisError] = useState<string | null>(null);

  async function submitAuditRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setMessage(null);
    setResult(null);
    setAiAnalysis(null);
    setAiAnalysisError(null);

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
      setAiAnalysis(result.aiAnalysis ?? null);
      setAiAnalysisError(result.aiAnalysisError ?? null);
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
      {result ? <AuditResults result={result} aiAnalysis={aiAnalysis} aiAnalysisError={aiAnalysisError} /> : null}
    </form>
  );
}

function AuditResults({
  result,
  aiAnalysis,
  aiAnalysisError,
}: {
  result: AuditScanResult;
  aiAnalysis: AuditAiAnalysis | null;
  aiAnalysisError: string | null;
}) {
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
      {aiAnalysis ? (
        <section className={styles.aiGuidance} aria-labelledby="ai-guidance-title">
          <h3 id="ai-guidance-title">AI guidance</h3>
          <p>{aiAnalysis.summary}</p>
          <ul>
            {aiAnalysis.explanations.map((explanation) => {
              const finding = result.findings.find((item) => item.id === explanation.findingId);
              return (
                <li key={explanation.findingId}>
                  <strong>{finding?.title ?? "Scan finding"} ({explanation.priority} priority)</strong>
                  <span>{explanation.plainEnglish}</span>
                  <span><b>Recommended fix:</b> {explanation.recommendation}</span>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
      {aiAnalysisError ? <p className={styles.aiUnavailable}>{aiAnalysisError}</p> : null}
      <p className={styles.disclaimer}>
        Automated accessibility checks do not replace manual accessibility testing.
      </p>
    </section>
  );
}
