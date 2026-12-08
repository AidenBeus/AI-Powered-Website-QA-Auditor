export type AuditFindingCategory = "page" | "image" | "link" | "accessibility" | "mobile";
export type AuditFindingSeverity = "error" | "warning";

export type AuditFinding = {
  id: string;
  category: AuditFindingCategory;
  severity: AuditFindingSeverity;
  title: string;
  evidence: string;
  affectedUrl: string;
  selector?: string;
};

export type AuditScanResult = {
  targetUrl: string;
  finalUrl: string;
  pageTitle: string | null;
  httpStatus: number | null;
  durationMs: number;
  mobileCheck: {
    completed: boolean;
    viewportWidth: number;
    viewportHeight: number;
    documentWidth: number | null;
  };
  findings: AuditFinding[];
};
