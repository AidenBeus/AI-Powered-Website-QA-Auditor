import { validateAuditUrl } from "@/lib/audit/validate-audit-url";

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

  return Response.json(
    {
      status: "validated",
      targetUrl: validation.normalizedUrl,
      message: "URL accepted. Scanning will be added in the next milestone.",
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
