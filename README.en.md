# Academic Research Assistant

[![Two results, two papers? Watch the animated walkthrough](docs/overview.jpg)](docs/overview.mp4)

[راهنمای فارسی](README.md) · [Watch with Persian narration](docs/overview.mp4) · [English subtitles](docs/overview.en.srt) · [Rendering guide](docs/motion.md)

An n8n workflow for topic-driven academic discovery, manual DOI lookup, abstract-based research reports, evidence gates, and delivery to Telegram and Bale.

## Setup

1. Start Docker Desktop or a Docker Engine with Docker Compose installed. Install Git if you want version control.
2. Copy `.env.example` to `.env`. Set `AI_BASE_URL`, `AI_API_KEY` and `AI_MODEL` for an OpenAI-compatible Chat Completions provider supporting JSON mode. Bot credentials are optional for preview mode. OpenAlex and Semantic Scholar keys improve access; IEEE and Scopus require their own credentials. DNS settings can be changed to the host network's DNS.
3. For V2 set `TELEGRAM_ADMIN_ID` to your own numeric private user ID and configure bot credentials. Each clone uses its own bot. Read the [scheduling setup, dashboard and node guide](docs/scheduling.md). Back up existing workflows before importing. If needed, choose your existing Docker context first.
4. In PowerShell run `.\install.ps1`. It generates missing `POSTGRES_PASSWORD` and `RESEARCH_SECRET`, starts the services and publishes both workflows by ID. Open http://localhost:5678 and create the owner account on a fresh install. For other shells, generate two different random secrets in .env, run `docker compose up -d`, then import and publish both `workflow.json` and `workflows/scheduler.json`. Use the same workflow IDs as in the files. Send `/start` privately to the bot. For manual-only use, run `docker compose up -d n8n` and import just `workflow.json`.
5. Open http://localhost:5678/form/academic-research-form. Enter a topic, optional translation language, 1–5 manual article DOI/link values, article count and delivery destination. Choose `preview` to see the report in Executions → Build Research Report. For webhook calls:

```powershell
$body = @{topic='Deep learning for medical imaging'; translate_to='Persian'; count=3; destinations='preview'; article_dois=@('10.1049/ipr2.70163')} | ConvertTo-Json
Invoke-RestMethod -Uri http://localhost:5678/webhook/academic-research -Method Post -ContentType 'application/json' -Body $body
```

The form and webhook acknowledge the request immediately; processing may take several minutes. Persistent data is stored in the Compose volume. Keep `.env` private.

## Search and verification

The AI proposes keywords and disciplines. Crossref, OpenAlex, DOAJ and Semantic Scholar provide general discovery. Europe PMC supports life sciences, ERIC supports education, IEEE Xplore supports engineering when configured, and Scopus is available with entitled credentials. Only supported scholarly endpoints are requested. Manual inputs are combined with automated results and prioritized. Failed providers remain visible in `sourceCoverage`.

The [Article Finder](https://github.com/mk18dev/article-finder) project (MIT, mk18dev) offers source discovery, an evidence-gated reference workflow, a 76-rule draft checker, citation auditing, systematic/scoping review and legitimate full-text retrieval. This project independently adapts its source verification principles to n8n. It records query provenance, requests canonical DOI metadata from Crossref, flags identity conflicts and retraction notices, records eleven evidence gates, and generates APA/IEEE-style reference drafts. Reviewer-dependent checks stay pending. The AI cannot approve a source. The report summarizes supplied abstracts, and pending papers are clearly labeled. Unavailable DOI lookups remain pending. Reference drafts require editorial verification, particularly author formatting, publication details and style. The upstream draft checker, PRISMA review, PDF downloader and full citation-manuscript crosswalk are separate tools and are not wired into this workflow.

## Node guide

| Node | Role |
|---|---|
| Research Form | Browser input form |
| Research Webhook | API input endpoint |
| Validate Request | Checks topic, count, translation, recipients and manual links |
| AI • Search Strategist | Generates search queries and disciplines |
| Search Plan | Parses and validates the AI search plan |
| Academic API Availability | Detects optional IEEE and Scopus credentials |
| Add Academic Articles (DOI / Link) | Accepts manual records and editable fixed links |
| Build Search Targets | Selects scholarly providers and builds requests |
| Search Selected Academic APIs | Queries the selected databases |
| Verify Metadata & Deduplicate | Filters, normalizes, merges and records provenance |
| Prepare DOI Audit | Prepares canonical DOI metadata requests |
| Resolve DOI Metadata | Retrieves Crossref records for identity checks |
| Article Finder • Evidence Gates | Records eleven gates, flags conflicts and retractions, creates reference drafts |
| AI • Rank & Summarize | Selects eligible candidates and summarizes in requested language |
| Build Research Report | Produces markdown, rich Telegram report, and structured evidence JSON |
| Prepare Bot Messages | Creates destination-specific message items |
| Telegram selected & configured | Checks selection and credentials |
| Bale selected & configured | Checks selection and credentials |
| Send to Telegram | Sends rich messages |
| Send to Bale | Sends HTML messages |

### Verification fields

Inspect `sourceVerification`, `verificationSummary`, `sourceCoverage`, `searchStrategy` and `formattedReportMarkdown` in the report. S1–S11 cover area, subject, search provenance, publication type, venue, credibility, identifiers, specialization/recency, tier, category and extraction. A reported retraction rejects a candidate; identity conflicts are excluded; unavailable evidence remains pending. No claim of official indexing or quality tier is inferred from publisher name or AI output.
