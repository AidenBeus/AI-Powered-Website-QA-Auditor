import assert from "node:assert/strict";
import test from "node:test";
import { isBlockedHost, validateAuditUrl } from "../src/lib/audit/validate-audit-url.ts";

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
