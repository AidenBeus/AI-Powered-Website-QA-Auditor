export type AuditAiPriority = "high" | "medium" | "low";

export type AuditAiExplanation = {
  findingId: string;
  plainEnglish: string;
  recommendation: string;
  priority: AuditAiPriority;
};

export type AuditAiAnalysis = {
  summary: string;
  explanations: AuditAiExplanation[];
};

const priorities = new Set<AuditAiPriority>(["high", "medium", "low"]);
const maxSummaryLength = 600;
const maxExplanationLength = 1_000;

function isShortText(value: unknown, maxLength: number): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.length <= maxLength;
}

export function validateAuditAiAnalysis(
  value: unknown,
  knownFindingIds: ReadonlySet<string>,
): AuditAiAnalysis | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null;
  }

  const candidate = value as Record<string, unknown>;
  if (!isShortText(candidate.summary, maxSummaryLength) || !Array.isArray(candidate.explanations)) {
    return null;
  }

  const seenFindingIds = new Set<string>();
  const explanations: AuditAiExplanation[] = [];

  for (const item of candidate.explanations) {
    if (typeof item !== "object" || item === null || Array.isArray(item)) {
      return null;
    }

    const explanation = item as Record<string, unknown>;
    if (
      typeof explanation.findingId !== "string" ||
      !knownFindingIds.has(explanation.findingId) ||
      seenFindingIds.has(explanation.findingId) ||
      !isShortText(explanation.plainEnglish, maxExplanationLength) ||
      !isShortText(explanation.recommendation, maxExplanationLength) ||
      typeof explanation.priority !== "string" ||
      !priorities.has(explanation.priority as AuditAiPriority)
    ) {
      return null;
    }

    seenFindingIds.add(explanation.findingId);
    explanations.push({
      findingId: explanation.findingId,
      plainEnglish: explanation.plainEnglish.trim(),
      recommendation: explanation.recommendation.trim(),
      priority: explanation.priority as AuditAiPriority,
    });
  }

  return { summary: candidate.summary.trim(), explanations };
}
