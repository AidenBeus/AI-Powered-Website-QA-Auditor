import type { AuditFinding, AuditFindingSeverity } from "./types";

const deductionBySeverity: Record<AuditFindingSeverity, number> = {
  error: 10,
  warning: 4,
};

export type QualityScoreDeduction = {
  findingId: string;
  title: string;
  category: AuditFinding["category"];
  severity: AuditFindingSeverity;
  points: number;
};

export type AuditQualityScore = {
  score: number;
  totalDeductions: number;
  deductions: QualityScoreDeduction[];
};

export function calculateQualityScore(findings: readonly AuditFinding[]): AuditQualityScore {
  const deductions = findings.map((finding) => ({
    findingId: finding.id,
    title: finding.title,
    category: finding.category,
    severity: finding.severity,
    points: deductionBySeverity[finding.severity],
  }));
  const totalDeductions = deductions.reduce((total, deduction) => total + deduction.points, 0);

  return {
    score: Math.max(0, 100 - totalDeductions),
    totalDeductions,
    deductions,
  };
}
