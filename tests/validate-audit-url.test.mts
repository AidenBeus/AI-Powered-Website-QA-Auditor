import assert from "node:assert/strict";
import test from "node:test";
import { isBlockedHost, validateAuditUrl } from "../src/lib/audit/validate-audit-url.ts";
import { validateAuditAiAnalysis } from "../src/lib/ai/analysis-contract.ts";
import { calculateQualityScore } from "../src/lib/audit/calculate-quality-score.ts";
import { buildAuditReportHtml } from "../src/lib/report/build-audit-report.ts";

test("allows ordinary public hostnames", () => {
  for (const url of ["https://example.com", "https://fcc.gov", "https://fdic.gov"]) {
    assert.equal(validateAuditUrl(url).ok, true, url);
  }
});

test("rejects private IPv4 URLs", () => {
  for (const url of ["http://127.0.0.1", "http://10.0.0.1", "http://169.254.169.254"]) {
    assert.equal(validateAuditUrl(url).ok, false, url);
  }
});

test("rejects loopback and private IPv6 URLs", () => {
  for (const url of ["http://[::1]", "http://[fc00::1]", "http://[fe80::1]"]) {
    assert.equal(validateAuditUrl(url).ok, false, url);
  }
});

test("rejects IPv4-mapped IPv6 private addresses in dotted and hexadecimal forms", () => {
  for (const url of [
    "http://[::ffff:10.0.0.1]",
    "http://[::ffff:a00:1]",
    "http://[::ffff:a9fe:a9fe]",
  ]) {
    assert.equal(validateAuditUrl(url).ok, false, url);
  }
});

test("recognizes public IPv6 and hostnames without prefix false positives", () => {
  assert.equal(isBlockedHost("2606:4700:4700::1111"), false);
  assert.equal(isBlockedHost("fcbarcelona.com"), false);
});

test("accepts AI explanations only for known scan finding IDs", () => {
  const analysis = validateAuditAiAnalysis(
    {
      summary: "One issue needs attention.",
      explanations: [
        {
          findingId: "image-1",
          plainEnglish: "A required image did not load.",
          recommendation: "Correct the image URL.",
          priority: "high",
        },
      ],
    },
    new Set(["image-1"]),
  );

  assert.equal(analysis?.explanations[0]?.findingId, "image-1");
});

test("rejects invented or duplicate AI finding IDs", () => {
  const base = {
    summary: "Issues found.",
    explanations: [
      {
        findingId: "made-up",
        plainEnglish: "This was not scanned.",
        recommendation: "Do something.",
        priority: "low",
      },
    ],
  };

  assert.equal(validateAuditAiAnalysis(base, new Set(["image-1"])), null);
});

test("calculates a transparent deterministic quality score", () => {
  const score = calculateQualityScore([
    {
      id: "page-error",
      category: "page",
      severity: "error",
      title: "Page failed",
      evidence: "HTTP 500",
      affectedUrl: "https://example.com",
    },
    {
      id: "mobile-warning",
      category: "mobile",
      severity: "warning",
      title: "Mobile overflow",
      evidence: "Document is too wide",
      affectedUrl: "https://example.com",
    },
  ]);

  assert.deepEqual(score, {
    score: 86,
    totalDeductions: 14,
    deductions: [
      { findingId: "page-error", title: "Page failed", category: "page", severity: "error", points: 10 },
      { findingId: "mobile-warning", title: "Mobile overflow", category: "mobile", severity: "warning", points: 4 },
    ],
  });
});

test("does not allow a quality score below zero", () => {
  const score = calculateQualityScore(Array.from({ length: 11 }, (_, index) => ({
    id: `error-${index}`,
    category: "page" as const,
    severity: "error" as const,
    title: "Page error",
    evidence: "HTTP 500",
    affectedUrl: "https://example.com",
  })));

  assert.equal(score.score, 0);
  assert.equal(score.totalDeductions, 110);
});

test("builds a standalone report and escapes untrusted finding and AI text", () => {
  const result = {
    targetUrl: "https://example.com",
    finalUrl: "https://example.com",
    pageTitle: "<script>alert(1)</script>",
    httpStatus: 200,
    durationMs: 123,
    mobileCheck: { completed: true, viewportWidth: 390, viewportHeight: 844, documentWidth: 390 },
    findings: [{
      id: "page-1",
      category: "page" as const,
      severity: "warning" as const,
      title: "<img src=x>",
      evidence: "Unsafe <b>text</b>",
      affectedUrl: "https://example.com/?q=<tag>",
    }],
  };
  const report = buildAuditReportHtml({
    generatedAt: "December 10, 2026",
    result,
    qualityScore: calculateQualityScore(result.findings),
    aiAnalysis: {
      summary: "<b>Summary</b>",
      explanations: [{ findingId: "page-1", plainEnglish: "<script>", recommendation: "Fix <tag>", priority: "medium" }],
    },
    aiAnalysisError: null,
  });

  assert.match(report, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(report, /&lt;b&gt;Summary&lt;\/b&gt;/);
  assert.doesNotMatch(report, /<script>alert\(1\)<\/script>/);
});
