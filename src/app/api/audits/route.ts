import { ScanCapacityError, runWithScanCapacity } from "@/lib/audit/scan-capacity";
import { calculateQualityScore } from "@/lib/audit/calculate-quality-score";
import { ScanTimeoutError, scanWebsite, UnsafeAuditTargetError } from "@/lib/audit/scan-website";
import { validateAuditUrl } from "@/lib/audit/validate-audit-url";
import { analyzeAuditWithGemini } from "@/lib/ai/gemini-audit-analysis";

type AuditRequestBody = {
  url?: unknown;
};

export async function POST(request: Request) {
  let body: AuditRequestBody;

  try {
    body = (await request.json()) as AuditRequestBody;
  } catch {
    return Response.json(
      {
        error: {
          code: "REQUEST_BODY_INVALID",
          message: "Send a JSON request body containing a website URL.",
        },
      },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const validation = validateAuditUrl(body?.url);

  if (!validation.ok) {
    return Response.json(
      { error: { code: validation.code, message: validation.message } },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const result = await runWithScanCapacity(() =>
      scanWebsite(validation.normalizedUrl),
    );
    const qualityScore = calculateQualityScore(result.findings);

    let aiAnalysis;
    let aiAnalysisError: string | undefined;
    try {
      aiAnalysis = await analyzeAuditWithGemini(result);
    } catch {
      aiAnalysisError = "AI explanations are unavailable, but the deterministic scan results are still shown.";
    }

    return Response.json(
      { status: "completed", result, qualityScore, aiAnalysis, aiAnalysisError },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof ScanCapacityError) {
      return Response.json(
        {
          error: {
            code: "SCANNER_BUSY",
            message: "The scanner is busy. Please try again in a moment.",
          },
        },
        { status: 429, headers: { "Cache-Control": "no-store" } },
      );
    }

    if (error instanceof UnsafeAuditTargetError) {
      return Response.json(
        {
          error: {
            code: "URL_HOST_NOT_ALLOWED",
            message: "The website must resolve only to public network addresses.",
          },
        },
        { status: 400, headers: { "Cache-Control": "no-store" } },
      );
    }

    if (error instanceof ScanTimeoutError) {
      return Response.json(
        {
          error: {
            code: "SCAN_TIMEOUT",
            message: "The website scan exceeded its 30-second limit.",
          },
        },
        { status: 504, headers: { "Cache-Control": "no-store" } },
      );
    }

    return Response.json(
      {
        error: {
          code: "SCAN_FAILED",
          message: "The website scan could not be completed. Please try again.",
        },
      },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
