import "server-only";

import AxeBuilder from "@axe-core/playwright";
import { lookup } from "node:dns/promises";
import { chromium, type BrowserContext, type Page } from "playwright";
import type { AuditFinding, AuditScanResult } from "./types";
import { isBlockedHost, validateAuditUrl } from "./validate-audit-url";

const PAGE_TIMEOUT_MS = 15_000;
const LINK_TIMEOUT_MS = 5_000;
const MAX_LINKS_TO_CHECK = 25;
const MAX_BROWSER_REQUESTS = 100;
const MAX_RESOURCE_FINDINGS = 25;
const MAX_LINK_FINDINGS = 25;
const MAX_ACCESSIBILITY_FINDINGS = 50;
const MOBILE_VIEWPORT = { width: 390, height: 844 };
const SCAN_TIMEOUT_MS = 30_000;

export class UnsafeAuditTargetError extends Error {
  constructor() {
    super("The audit target does not resolve to a public network address.");
  }
}

export class ScanTimeoutError extends Error {
  constructor() {
    super("The scan exceeded its overall time limit.");
  }
}

export async function scanWebsite(targetUrl: string): Promise<AuditScanResult> {
  await assertPublicUrl(targetUrl);

  const startedAt = Date.now();
  const deadline = startedAt + SCAN_TIMEOUT_MS;
  const findings: AuditFinding[] = [];
  const failedImageUrls = new Set<string>();
  let requestCount = 0;
  const checkedHosts = new Map<string, Promise<void>>();
  const browser = await chromium.launch({ headless: true });

  try {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      userAgent: "Website-QA-Auditor/0.1 (+local MVP scan)",
    });

    await protectNetworkRequests(context, checkedHosts, () => {
      requestCount += 1;
      return requestCount <= MAX_BROWSER_REQUESTS;
    });

    const page = await context.newPage();
    recordFailedImages(page, findings, failedImageUrls);

    let responseStatus: number | null = null;

    try {
      const response = await page.goto(targetUrl, {
        waitUntil: "domcontentloaded",
        timeout: remainingTime(deadline, PAGE_TIMEOUT_MS),
      });
      responseStatus = response?.status() ?? null;

      if (responseStatus !== null && responseStatus >= 400) {
        findings.push({
          id: "page-http-error",
          category: "page",
          severity: "error",
          title: `Page returned HTTP ${responseStatus}`,
          evidence: `The requested page responded with HTTP ${responseStatus}.`,
          affectedUrl: page.url(),
        });
      }
    } catch (error) {
      if (error instanceof UnsafeAuditTargetError) {
        throw error;
      }

      findings.push({
        id: "page-load-failed",
        category: "page",
        severity: "error",
        title: "Page could not be loaded",
        evidence: publicErrorMessage(error, "The page did not finish loading within the scan limit."),
        affectedUrl: targetUrl,
      });
    }

    const finalUrl = page.url() || targetUrl;
    const pageTitle = await readPageTitle(page);
    const mobileCheck = findings.some((finding) => finding.id === "page-load-failed")
      ? incompleteMobileCheck()
      : await checkMobileViewport(finalUrl, context, findings, deadline);

    if (!findings.some((finding) => finding.id === "page-load-failed")) {
      await checkAccessibility(page, findings, deadline);
      await checkLinks(page, context, findings, deadline);
    }

    await context.close();

    return {
      targetUrl,
      finalUrl,
      pageTitle,
      httpStatus: responseStatus,
      durationMs: Date.now() - startedAt,
      mobileCheck,
      findings,
    };
  } finally {
    await browser.close();
  }
}

async function checkMobileViewport(
  targetUrl: string,
  context: BrowserContext,
  findings: AuditFinding[],
  deadline: number,
) {
  const page = await context.newPage();
  await page.setViewportSize(MOBILE_VIEWPORT);

  await page.route("**/*", async (route) => {
    const resourceType = route.request().resourceType();

    if (resourceType === "image" || resourceType === "media" || resourceType === "font") {
      await route.abort("blockedbyclient");
      return;
    }

    await route.fallback();
  });

  try {
    await page.goto(targetUrl, {
      waitUntil: "domcontentloaded",
      timeout: remainingTime(deadline, PAGE_TIMEOUT_MS),
    });
    await page.waitForTimeout(Math.min(150, remainingTime(deadline, 150)));

    const measurements = await page.evaluate(() => {
      const documentWidth = Math.max(
        document.documentElement.scrollWidth,
        document.body?.scrollWidth ?? 0,
      );
      return { documentWidth };
    });

    if (measurements.documentWidth > MOBILE_VIEWPORT.width + 1) {
      findings.push({
        id: "mobile-horizontal-overflow",
        category: "mobile",
        severity: "warning",
        title: "Page has horizontal overflow on mobile",
        evidence: `Document width is ${measurements.documentWidth}px in a ${MOBILE_VIEWPORT.width}px viewport.`,
        affectedUrl: page.url(),
      });
    }

    return {
      completed: true,
      viewportWidth: MOBILE_VIEWPORT.width,
      viewportHeight: MOBILE_VIEWPORT.height,
      documentWidth: measurements.documentWidth,
    };
  } catch (error) {
    if (error instanceof ScanTimeoutError) {
      throw error;
    }
    findings.push({
      id: "mobile-check-incomplete",
      category: "mobile",
      severity: "warning",
      title: "Mobile viewport check could not complete",
      evidence: publicErrorMessage(error, "The page did not finish loading at the mobile viewport."),
      affectedUrl: targetUrl,
    });
    return incompleteMobileCheck();
  } finally {
    await page.close();
  }
}

function incompleteMobileCheck() {
  return {
    completed: false,
    viewportWidth: MOBILE_VIEWPORT.width,
    viewportHeight: MOBILE_VIEWPORT.height,
    documentWidth: null,
  };
}

async function checkAccessibility(page: Page, findings: AuditFinding[], deadline: number) {
  try {
    const results = await runBeforeDeadline(
      () => new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze(),
      deadline,
    );

    for (const violation of results.violations.slice(0, MAX_ACCESSIBILITY_FINDINGS)) {
      const firstTarget = violation.nodes[0]?.target;
      const impact = violation.impact ?? "unknown";

      findings.push({
        id: `accessibility-${violation.id}`,
        category: "accessibility",
        severity:
          impact === "critical" || impact === "serious" ? "error" : "warning",
        title: violation.help,
        evidence: `${violation.id} (${impact} impact): ${violation.nodes.length} affected element${violation.nodes.length === 1 ? "" : "s"}.`,
        affectedUrl: page.url(),
        selector: firstTarget ? JSON.stringify(firstTarget) : undefined,
      });
    }
  } catch (error) {
    if (error instanceof ScanTimeoutError) {
      throw error;
    }
    findings.push({
      id: "accessibility-scan-incomplete",
      category: "accessibility",
      severity: "warning",
      title: "Automated accessibility check could not complete",
      evidence: "The page loaded, but axe-core could not finish its automated analysis.",
      affectedUrl: page.url(),
    });
  }
}

async function protectNetworkRequests(
  context: BrowserContext,
  checkedHosts: Map<string, Promise<void>>,
  countRequest: () => boolean,
) {
  await context.route("**/*", async (route) => {
    const requestUrl = route.request().url();

    if (!requestUrl.startsWith("http://") && !requestUrl.startsWith("https://")) {
      await route.continue();
      return;
    }

    if (!countRequest()) {
      await route.abort("blockedbyclient");
      return;
    }

    try {
      const host = new URL(requestUrl).hostname;
      const safetyCheck = checkedHosts.get(host) ?? assertPublicHostname(host);
      checkedHosts.set(host, safetyCheck);
      await safetyCheck;
      await route.continue();
    } catch {
      await route.abort("blockedbyclient");
    }
  });
}

function recordFailedImages(
  page: Page,
  findings: AuditFinding[],
  failedImageUrls: Set<string>,
) {
  page.on("response", (response) => {
    if (
      response.request().resourceType() === "image" &&
      response.status() >= 400
    ) {
      addImageFinding(
        findings,
        failedImageUrls,
        response.url(),
        `Image returned HTTP ${response.status()}`,
      );
    }
  });

  page.on("requestfailed", (request) => {
    if (request.resourceType() === "image") {
      addImageFinding(
        findings,
        failedImageUrls,
        request.url(),
        request.failure()?.errorText ?? "Image request failed",
      );
    }
  });
}

function addImageFinding(
  findings: AuditFinding[],
  failedImageUrls: Set<string>,
  imageUrl: string,
  evidence: string,
) {
  if (failedImageUrls.has(imageUrl) || findings.length >= MAX_RESOURCE_FINDINGS) {
    return;
  }

  failedImageUrls.add(imageUrl);
  findings.push({
    id: `image-${failedImageUrls.size}`,
    category: "image",
    severity: "error",
    title: "Image resource failed to load",
    evidence,
    affectedUrl: imageUrl,
  });
}

async function checkLinks(
  page: Page,
  context: BrowserContext,
  findings: AuditFinding[],
  deadline: number,
) {
  const linkUrls = await page.locator("a[href]").evaluateAll((anchors) =>
    [...new Set(
      anchors
        .map((anchor) => (anchor as HTMLAnchorElement).href)
        .filter((href) => href.startsWith("http://") || href.startsWith("https://")),
    )],
  );

  const linksToCheck = linkUrls.slice(0, MAX_LINKS_TO_CHECK);

  if (linksToCheck.length === 0) {
    return;
  }

  const linkPage = await context.newPage();
  let blockedByScanner = false;
  await linkPage.route("**/*", async (route) => {
    if (route.request().isNavigationRequest()) {
      await route.fallback();
      return;
    }

    await route.abort("blockedbyclient");
  });

  try {
    for (const linkUrl of linksToCheck) {
      try {
        const response = await navigateToLink(linkPage, linkUrl, deadline);
        const status = response?.status();

        if (status !== undefined && status >= 400) {
          addLinkFinding(
            findings,
            linkUrl,
            `Link returned HTTP ${status}`,
            "error",
          );
        }
      } catch (error) {
        if (error instanceof ScanTimeoutError) {
          throw error;
        }

        if (isScannerBlockedError(error)) {
          blockedByScanner = true;
          continue;
        }

        addLinkFinding(
          findings,
          linkUrl,
          publicErrorMessage(error, "The link could not be verified after two attempts."),
          "warning",
        );
      }
    }

    if (blockedByScanner) {
      findings.push({
        id: "link-check-limited",
        category: "link",
        severity: "warning",
        title: "Some links were not checked",
        evidence: "The scanner reached a safety or resource limit before every link could be verified.",
        affectedUrl: page.url(),
      });
    }
  } finally {
    await linkPage.close();
  }
}

function isScannerBlockedError(error: unknown): boolean {
  return error instanceof Error && error.message.includes("ERR_BLOCKED_BY_CLIENT");
}

async function navigateToLink(page: Page, linkUrl: string, deadline: number) {
  let lastError: unknown;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      return await page.goto(linkUrl, {
        waitUntil: "commit",
        timeout: remainingTime(deadline, LINK_TIMEOUT_MS),
      });
    } catch (error) {
      if (error instanceof ScanTimeoutError) {
        throw error;
      }

      lastError = error;
    }
  }

  throw lastError;
}

function addLinkFinding(
  findings: AuditFinding[],
  linkUrl: string,
  evidence: string,
  severity: "error" | "warning",
) {
  if (findings.filter((finding) => finding.category === "link").length >= MAX_LINK_FINDINGS) {
    return;
  }

  findings.push({
    id: `link-${findings.filter((finding) => finding.category === "link").length + 1}`,
    category: "link",
    severity,
    title: severity === "error" ? "Broken link" : "Link could not be verified",
    evidence,
    affectedUrl: linkUrl,
  });
}

async function readPageTitle(page: Page): Promise<string | null> {
  try {
    return await page.title();
  } catch {
    return null;
  }
}

async function assertPublicUrl(value: string) {
  const validation = validateAuditUrl(value);

  if (!validation.ok) {
    throw new UnsafeAuditTargetError();
  }

  await assertPublicHostname(new URL(validation.normalizedUrl).hostname);
}

async function assertPublicHostname(hostname: string) {
  const host = hostname.replace(/^\[|\]$/g, "");

  if (isBlockedHost(host)) {
    throw new UnsafeAuditTargetError();
  }

  let addresses: { address: string }[];

  try {
    addresses = await lookup(host, { all: true, verbatim: true });
  } catch {
    throw new UnsafeAuditTargetError();
  }

  if (addresses.length === 0 || addresses.some(({ address }) => isPrivateIpAddress(address))) {
    throw new UnsafeAuditTargetError();
  }
}

function isPrivateIpAddress(address: string): boolean {
  return isBlockedHost(address);
}

function publicErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.name === "TimeoutError") {
    return "The request exceeded the scan time limit.";
  }

  return fallback;
}

function remainingTime(deadline: number, maximum: number): number {
  const remaining = deadline - Date.now();

  if (remaining <= 0) {
    throw new ScanTimeoutError();
  }

  return Math.min(remaining, maximum);
}

async function runBeforeDeadline<T>(task: () => Promise<T>, deadline: number): Promise<T> {
  const timeout = remainingTime(deadline, Number.MAX_SAFE_INTEGER);

  return await new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new ScanTimeoutError()), timeout);

    task().then(
      (result) => {
        clearTimeout(timer);
        resolve(result);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}
