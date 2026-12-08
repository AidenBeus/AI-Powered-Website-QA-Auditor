import { isIP } from "node:net";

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

export function isBlockedHost(hostname: string): boolean {
  const host = hostname.replace(/^\[|\]$/g, "").toLowerCase();

  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) {
    return true;
  }

  const ipVersion = isIP(host);

  if (ipVersion === 4) {
    return isBlockedIpv4(host);
  }

  if (ipVersion === 6) {
    return isBlockedIpv6(host);
  }

  return false;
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
  const segments = parseIpv6(host);

  if (segments === null) {
    return true;
  }

  const isIpv4Compatible = segments.slice(0, 6).every((segment) => segment === 0);
  const isIpv4Mapped =
    segments.slice(0, 5).every((segment) => segment === 0) && segments[5] === 0xffff;

  if (isIpv4Compatible || isIpv4Mapped) {
    return isBlockedIpv4(ipv4FromSegments(segments[6], segments[7]));
  }

  return (
    segments.every((segment) => segment === 0) ||
    (segments.slice(0, 7).every((segment) => segment === 0) && segments[7] === 1) ||
    (segments[0] & 0xfe00) === 0xfc00 ||
    (segments[0] & 0xffc0) === 0xfe80 ||
    (segments[0] & 0xff00) === 0xff00
  );
}

function parseIpv6(host: string): number[] | null {
  const [head, tail, ...extraParts] = host.split("::");

  if (extraParts.length > 0) {
    return null;
  }

  const headParts = head ? head.split(":") : [];
  const tailParts = tail ? tail.split(":") : [];
  const expandedTailParts = expandIpv4Tail(tailParts) ?? expandIpv4Tail(headParts);

  if (expandedTailParts === null) {
    return null;
  }

  const usesCompressedNotation = host.includes("::");
  const parts = usesCompressedNotation
    ? [...headParts, ...Array(8 - headParts.length - expandedTailParts.length).fill("0"), ...expandedTailParts]
    : expandedTailParts;

  if (parts.length !== 8 || parts.some((part) => !/^[0-9a-f]{1,4}$/i.test(part))) {
    return null;
  }

  return parts.map((part) => Number.parseInt(part, 16));
}

function expandIpv4Tail(parts: string[]): string[] | null {
  const lastPart = parts.at(-1);

  if (!lastPart?.includes(".")) {
    return parts;
  }

  if (!isIP(lastPart) || isIP(lastPart) !== 4) {
    return null;
  }

  const [first, second, third, fourth] = lastPart.split(".").map(Number);
  return [...parts.slice(0, -1), ((first << 8) + second).toString(16), ((third << 8) + fourth).toString(16)];
}

function ipv4FromSegments(high: number, low: number): string {
  return [high >> 8, high & 0xff, low >> 8, low & 0xff].join(".");
}
