| Date | What | Hours |
| ----- | ----- | ----- |
| 2026-11-6 | Planning and determining project | 2 |
| 2026-12-06 | Initialized the Next.js application foundation, created the landing page, and verified linting and production build | 2 |
| 2026-12-06 | Added the website URL form, audit API route, and server-side URL validation | 3 |
| 2026-12-07 | Hardened SSRF protections, fixed IP validation, and added security regression tests | 3 |
| 2026-12-08 | Refined mobile checks, added an overall scan deadline, and improved link-report accuracy | 2 |
| 2026-12-09 | Integrated Gemini for grounded AI explanations, added secure environment configuration, updated the results dashboard, and verified tests, linting, and production build | 3 |
| 2026-12-10 | Added a transparent quality-score dashboard and a downloadable HTML report containing scan findings, score details, and Gemini recommendations | 4 |
| 2026-12-10 | Wrote up the report for final submission | 1 |

## Final Project Write-Up
### Project goal

For my final project, I built an AI-Powered Website QA Auditor. My goal was to create a practical tool that lets a user enter a public website URL and receive an comprehensible quality report. I wanted the project to demonstrate both QA skills and responsible use of AI. Specifically, I wanted deterministic automated checks to find real website problems, while Gemini AI explained those verified findings in plain language and suggested fixes. I built this mostly as a way to build my skills and my resume, but anyone can use this project to check the quality of their website.

### What I built

The application is built with Next.js, TypeScript, Playwright, axe-core, and the Google Gemini API. It currently:

- Validates submitted URLs and blocks unsafe internal/private network targets.
- Scans one public page for page-load failures, broken links, failed images, accessibility violations, and mobile horizontal overflow.
- Applies a 30-second scan limit and request limits to keep scans bounded.
- Calculates a transparent quality score from deterministic findings only.
- Uses Gemini to translate actual scan findings into plain-English explanations and recommended fixes.
- Creates a downloadable HTML report with the audit results, score, findings, and AI guidance.

### What I tried and why

I chose Playwright because I already have some experience with it and think it is useful. I used axe-core because it is a free open-source tool to scan websites and other HTML-based environments. I deliberately separated deterministic scanning from AI analysis because AI is not always right and does not see the page in the same way humans do. 

### How I tested it / evidence that it worked

I verified the project by trying several different websites, including BYU's homepage. I also inputed invalid URLs to make sure my scan did not run. I checked that valid links were scanned, issues found were valid, that the AI gave accurate recommendations, and that the HTML report generated. 

I also ran the following project checks:

```powershell
npm test
npm run lint
npm run build
```

These checks passed on the final iteration of this project. The unit tests cover URL security validation, AI finding-ID validation, score calculation, and HTML escaping in reports. The production build succeeding showed that the application can compile for deployment.

### Code and learning resources

My source code is available [\[here\]](https://github.com/AidenBeus/AI-Powered-Website-QA-Auditor).

Key resources I used include:

- Next.js documentation
- Playwright documentation
- axe-core / axe DevTools documentation
- Google Gemini API

### Lessons learned

The most important lesson I learned was that it is better to be explicit with AI and be over demanding with it than to be loose. For example, I learned that a useful AI feature needs reliable structured input and output validation. Otherwise, it can sound convincing and confident while being incorrect. Giving AI few guardrails or proper instructions sometimes let the AI run wild or do things I did not want it to do.  I also learned and experimented with using multiple AI agents to code. I used Codex to perform all of my coding while using Opencode to perform validation, security, and quality checks.   

I also learned what axe-core was. I was not familiar with it before starting this project. But as I was planning with AI, it suggested axe-core and after looking into it, I decided it would be a good resource to use.

The hardest challenge I had to getting a Gemini API key set up. It took me a bit to figure where to get one, what plan I wanted, and how to integrate it into my project. I ended up using a free tier, but if this were to be an actual production level software, I would need to upgrade to a paid one. 

### What I would do differently

If I started again, I would design the architecture earlier. I had a good idea of what I wanted to build, but the architecture changed and adapted as I worked on it. That is fine, but if I had a more structured plan at the beginning, it would have made developing this more smooth. 

For a future version, I would add user accounts, where people can create an account, store their website URLs, and view previous scans. Before deploying broadly, I would also move browser scanning into an isolated service with stronger network controls and rate limiting.

### Reusability and future value

Future students could use this project to scan their own websites. A lot of CS students have coded up their own websites, or will for a project. Having a simple way to run a scan would help students ensure their websites are high quality and professional. 
