"use client";

import { FormEvent, useState } from "react";
import styles from "./audit-request-form.module.css";

type ApiResponse = {
  status?: "validated";
  targetUrl?: string;
  message?: string;
  error?: { message?: string };
};

export function AuditRequestForm() {
  const [url, setUrl] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submitAuditRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setMessage(null);

    try {
      const response = await fetch("/api/audits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const result = (await response.json()) as ApiResponse;

      if (!response.ok) {
        setIsError(true);
        setMessage(result.error?.message ?? "We could not validate that website URL.");
        return;
      }

      setIsError(false);
      setMessage(`Ready to scan: ${result.targetUrl}`);
    } catch {
      setIsError(true);
      setMessage("We could not reach the audit service. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={submitAuditRequest} noValidate>
      <label className={styles.label} htmlFor="website-url">
        Website URL
      </label>
      <div className={styles.controls}>
        <input
          id="website-url"
          className={styles.input}
          type="url"
          name="url"
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          placeholder="https://example.com"
          autoComplete="url"
          inputMode="url"
          required
          aria-describedby="url-help audit-status"
        />
        <button className={styles.button} type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Validating…" : "Start audit"}
        </button>
      </div>
      <p id="url-help" className={styles.helpText}>
        Enter a public HTTP or HTTPS website. No scan runs until the URL is accepted.
      </p>
      {message ? (
        <p
          id="audit-status"
          className={isError ? styles.error : styles.success}
          role="status"
        >
          {message}
        </p>
      ) : null}
    </form>
  );
}
