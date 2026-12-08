# Website QA Auditor

An AI-assisted website QA auditor that will identify concrete website quality issues and explain how to resolve them.

## Current status

The MVP scanner is implemented with URL validation, deterministic browser checks, automated accessibility checks, and a basic mobile-overflow check.

## Development

```powershell
npm install
npx playwright install chromium
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Current MVP scan

Each audit checks one public page, records its page title and HTTP status, reports failed image resources plus up to 25 broken or unreachable links, runs automated axe-core accessibility checks against WCAG 2.0/2.1 A and AA rules, and checks a 390 × 844 mobile viewport for document-level horizontal overflow. Scans have a 30-second overall limit. Automated accessibility checks do not replace manual accessibility testing.
