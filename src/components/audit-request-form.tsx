"use client";

import { FormEvent, useState } from "react";
import type { AuditScanResult } from "@/lib/audit/types";
import type { AuditAiAnalysis } from "@/lib/ai/analysis-contract";
import type { AuditQualityScore } from "@/lib/audit/calculate-quality-score";
import { buildAuditReportHtml } from "@/lib/report/build-audit-report";
import styles from "./audit-request-form.module.css";

type ApiResponse = {
  status?: "completed";
  result?: AuditScanResult;
  qualityScore?: AuditQualityScore;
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
  const [qualityScore, setQualityScore] = useState<AuditQualityScore | null>(null);
  const [aiAnalysis, setAiAnalysis] = useState<AuditAiAnalysis | null>(null);
  const [aiAnalysisError, setAiAnalysisError] = useState<string | null>(null);

  async function submitAuditRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setMessage(null);
    setResult(null);
    setQualityScore(null);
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
      setQualityScore(result.qualityScore ?? null);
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
      {result ? <AuditResults result={result} qualityScore={qualityScore} aiAnalysis={aiAnalysis} aiAnalysisError={aiAnalysisError} /> : null}
    </form>
  );
}

function AuditResults({
  result,
  qualityScore,
  aiAnalysis,
  aiAnalysisError,
}: {
  result: AuditScanResult;
  qualityScore: AuditQualityScore | null;
  aiAnalysis: AuditAiAnalysis | null;
  aiAnalysisError: string | null;
}) {
  function downloadReport() {
    if (!qualityScore) {
      return;
    }

    const report = buildAuditReportHtml({
      generatedAt: new Date().toLocaleString(),
      result,
      qualityScore,
      aiAnalysis,
      aiAnalysisError,
    });
    const downloadUrl = URL.createObjectURL(new Blob([report], { type: "text/html;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = downloadUrl;
    link.download = "website-qa-audit-report.html";
    link.click();
    URL.revokeObjectURL(downloadUrl);
  }

  return (
    <section className={styles.results} aria-labelledby="scan-results-title">
      <div className={styles.resultsHeader}>
        <h2 id="scan-results-title">Scan results</h2>
        <div className={styles.resultsActions}>
          <p>{result.durationMs} ms</p>
          {qualityScore ? <button className={styles.downloadButton} type="button" onClick={downloadReport}>Download report</button> : null}
        </div>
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
      {qualityScore ? <QualityScore score={qualityScore} /> : null}
      {result.findings.length === 0 ? (
        <p className={styles.noFindings}>
          No page, image, link, accessibility, or mobile-viewport findings were found within this limited scan.
        </p>
      ) : (
        <ul className={styles.findings}>
          {result.findings.map((finding) => (
            <li key={finding.id}>
              <div className={styles.findingHeader}>
                <strong>{finding.title}</strong>
                <span className={`${styles.badge} ${styles[`severity${finding.severity}`]}`}>
                  {finding.severity}
                </span>
                <span className={styles.category}>{finding.category}</span>
              </div>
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

function QualityScore({ score }: { score: AuditQualityScore }) {
  return (
    <section className={styles.scoreCard} aria-labelledby="quality-score-title">
      <div>
        <h3 id="quality-score-title">Quality score</h3>
        <p>Based only on this limited automated scan, not AI guidance.</p>
      </div>
      <strong className={styles.scoreValue}>{score.score}<span>/100</span></strong>
      {score.deductions.length > 0 ? (
        <details className={styles.deductionDetails}>
          <summary>Why points were deducted ({score.totalDeductions} total)</summary>
          <ul>
            {score.deductions.map((deduction) => (
              <li key={deduction.findingId}>
                -{deduction.points}: {deduction.title} ({deduction.category}, {deduction.severity})
              </li>
            ))}
          </ul>
        </details>
      ) : (
        <p>No findings deducted points in this scan.</p>
      )}
    </section>
  );
}
