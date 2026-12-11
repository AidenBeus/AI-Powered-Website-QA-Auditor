import type { AuditAiAnalysis } from "@/lib/ai/analysis-contract";
import type { AuditQualityScore } from "@/lib/audit/calculate-quality-score";
import type { AuditScanResult } from "@/lib/audit/types";

export type AuditReportData = {
  generatedAt: string;
  result: AuditScanResult;
  qualityScore: AuditQualityScore;
  aiAnalysis: AuditAiAnalysis | null;
  aiAnalysisError: string | null;
};

function escapeHtml(value: string | number | null | undefined): string {
  return String(value ?? "Unavailable")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function findingRows(result: AuditScanResult): string {
  if (result.findings.length === 0) {
    return "<p>No page, image, link, accessibility, or mobile-viewport findings were found within this limited scan.</p>";
  }

  return `<ol>${result.findings.map((finding) => `
    <li>
      <h3>${escapeHtml(finding.title)}</h3>
      <p><strong>Severity:</strong> ${escapeHtml(finding.severity)} | <strong>Category:</strong> ${escapeHtml(finding.category)}</p>
      <p>${escapeHtml(finding.evidence)}</p>
      ${finding.selector ? `<p><strong>Selector:</strong> <code>${escapeHtml(finding.selector)}</code></p>` : ""}
      <p><strong>Affected URL:</strong> <code>${escapeHtml(finding.affectedUrl)}</code></p>
    </li>`).join("")}</ol>`;
}

function aiSection(data: AuditReportData): string {
  if (!data.aiAnalysis) {
    return `<p>${escapeHtml(data.aiAnalysisError ?? "AI guidance was not available for this audit.")}</p>`;
  }

  return `
    <p>${escapeHtml(data.aiAnalysis.summary)}</p>
    <ol>${data.aiAnalysis.explanations.map((explanation) => `
      <li>
        <h3>${escapeHtml(explanation.findingId)} (${escapeHtml(explanation.priority)} priority)</h3>
        <p>${escapeHtml(explanation.plainEnglish)}</p>
        <p><strong>Recommended fix:</strong> ${escapeHtml(explanation.recommendation)}</p>
      </li>`).join("")}</ol>`;
}

export function buildAuditReportHtml(data: AuditReportData): string {
  const { result, qualityScore } = data;
  const deductions = qualityScore.deductions.length === 0
    ? "<p>No findings deducted points in this scan.</p>"
    : `<ul>${qualityScore.deductions.map((deduction) => `<li>-${deduction.points}: ${escapeHtml(deduction.title)} (${escapeHtml(deduction.category)}, ${escapeHtml(deduction.severity)})</li>`).join("")}</ul>`;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Website QA Audit Report</title>
  <style>
    body { max-width: 900px; margin: 0 auto; padding: 32px; color: #1f2937; font: 16px/1.5 Arial, sans-serif; }
    h1, h2, h3 { color: #173b5f; } h1 { margin-bottom: 0; } h2 { border-bottom: 1px solid #dbe4f0; padding-bottom: 6px; margin-top: 32px; }
    .muted { color: #526578; } .score { font-size: 2rem; font-weight: 700; color: #17623a; } code { overflow-wrap: anywhere; }
    li { margin: 12px 0; } li h3 { margin-bottom: 2px; font-size: 1rem; } @media print { body { padding: 0; } }
  </style>
</head>
<body>
  <h1>Website QA Audit Report</h1>
  <p class="muted">Generated ${escapeHtml(data.generatedAt)}</p>

  <h2>Scan summary</h2>
  <dl>
    <dt>Target URL</dt><dd>${escapeHtml(result.targetUrl)}</dd>
    <dt>Final URL</dt><dd>${escapeHtml(result.finalUrl)}</dd>
    <dt>Page title</dt><dd>${escapeHtml(result.pageTitle)}</dd>
    <dt>HTTP status</dt><dd>${escapeHtml(result.httpStatus)}</dd>
    <dt>Duration</dt><dd>${escapeHtml(result.durationMs)} ms</dd>
    <dt>Mobile check</dt><dd>${result.mobileCheck.completed ? `${result.mobileCheck.viewportWidth} x ${result.mobileCheck.viewportHeight}px viewport; ${escapeHtml(result.mobileCheck.documentWidth)}px document width` : "Could not complete"}</dd>
  </dl>

  <h2>Quality score</h2>
  <p class="score">${qualityScore.score}/100</p>
  <p>Score starts at 100 and deducts 10 points per deterministic error and 4 points per deterministic warning. AI guidance does not affect it.</p>
  ${deductions}

  <h2>Deterministic findings</h2>
  ${findingRows(result)}

  <h2>AI guidance</h2>
  ${aiSection(data)}

  <p class="muted">Automated accessibility checks do not replace manual accessibility testing. This report reflects a limited, point-in-time automated scan.</p>
</body>
</html>`;
}
