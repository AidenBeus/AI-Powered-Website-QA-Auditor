export type AuditUrlValidationResult =
  | { ok: true; normalizedUrl: string }
  | { ok: false; code: AuditUrlErrorCode; message: string };

type AuditUrlErrorCode =
  | "URL_REQUIRED"
  | "URL_TOO_LONG"
  | "URL_INVALID"
  | "URL_PROTOCOL_NOT_ALLOWED"
  | "URL_CREDENTIALS_NOT_ALLOWED"
  | "URL_PORT_NOT_ALLOWED"
  | "URL_HOST_NOT_ALLOWED";

const MAX_URL_LENGTH = 2_048;

export function validateAuditUrl(value: unknown): AuditUrlValidationResult {
  if (typeof value !== "string" || value.trim().length === 0) {
    return validationError("URL_REQUIRED", "Enter a website URL to audit.");
  }

  const candidate = value.trim();

  if (candidate.length > MAX_URL_LENGTH) {
    return validationError("URL_TOO_LONG", "The website URL is too long.");
  }

  let parsedUrl: URL;

  try {
    parsedUrl = new URL(candidate);
  } catch {
    return validationError("URL_INVALID", "Enter a complete, valid website URL.");
  }

  if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
    return validationError(
      "URL_PROTOCOL_NOT_ALLOWED",
      "Only HTTP and HTTPS website URLs can be audited.",
    );
  }

  if (parsedUrl.username || parsedUrl.password) {
    return validationError(
      "URL_CREDENTIALS_NOT_ALLOWED",
      "Website URLs with embedded credentials are not allowed.",
    );
  }

  if (parsedUrl.port) {
    return validationError(
      "URL_PORT_NOT_ALLOWED",
      "Website URLs must use the default HTTP or HTTPS port.",
    );
  }

  if (isBlockedHost(parsedUrl.hostname)) {
    return validationError(
      "URL_HOST_NOT_ALLOWED",
      "Local, private, and reserved network addresses cannot be audited.",
    );
  }

  return { ok: true, normalizedUrl: parsedUrl.toString() };
}

function validationError(
  code: AuditUrlErrorCode,
  message: string,
): AuditUrlValidationResult {
  return { ok: false, code, message };
}

function isBlockedHost(hostname: string): boolean {
  const host = hostname.replace(/^\[|\]$/g, "").toLowerCase();

  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) {
    return true;
  }

  return isBlockedIpv4(host) || isBlockedIpv6(host);
}

function isBlockedIpv4(host: string): boolean {
  const octets = host.split(".");

  if (
    octets.length !== 4 ||
    octets.some((octet) => !/^\d{1,3}$/.test(octet))
  ) {
    return false;
  }

  const [first, second] = octets.map(Number);

  if (octets.some((octet) => Number(octet) > 255)) {
    return true;
  }

  return (
    first === 0 ||
    first === 10 ||
    first === 127 ||
    first >= 224 ||
    (first === 100 && second >= 64 && second <= 127) ||
    (first === 169 && second === 254) ||
    (first === 172 && second >= 16 && second <= 31) ||
    (first === 192 && second === 0) ||
    (first === 192 && second === 168) ||
    (first === 198 && second >= 18 && second <= 19) ||
    (first === 198 && second === 51) ||
    (first === 203 && second === 0)
  );
}

function isBlockedIpv6(host: string): boolean {
  return (
    host === "::" ||
    host === "::1" ||
    host.startsWith("fc") ||
    host.startsWith("fd") ||
    host.startsWith("fe8") ||
    host.startsWith("fe9") ||
    host.startsWith("fea") ||
    host.startsWith("feb") ||
    host.startsWith("::ffff:127.")
  );
}
