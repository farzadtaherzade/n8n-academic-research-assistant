# Academic Research Assistant

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)

[فارسی](README.md) · [V3 motion video (Persian)](docs/Academic-Research-V3-Motion-FA.mp4) · [Node reference](docs/nodes.md)

Search academic databases once or follow a topic on a schedule. n8n checks paper metadata and generates structured summaries from abstracts, with source links and optional translation. Telegram manages topics in English or Persian. Reports can go to Telegram, Bale, or both.

![Example Telegram menus for the dashboard, time picker and topic sources](docs/images/bot-en.png)

[![V3 motion video preview](docs/images/v3-motion-preview.jpg)](docs/Academic-Research-V3-Motion-FA.mp4)

**V3 walkthrough** — two minutes of Persian narration and captions, animated workflows and setup.

## Setup

Start Docker with Compose. For a fresh install, run in PowerShell from the cloned repository.

```powershell
Copy-Item .env.example .env
notepad .env
```

| Set in `.env` | Purpose |
|---|---|
| `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL` | OpenAI-compatible Chat Completions provider with JSON support |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_ADMIN_ID` | Dedicated bot token and the owner's numeric Telegram user ID for private management |
| `TELEGRAM_CHAT_ID` | Report destination. Use your user ID for personal delivery |
| `BALE_BOT_TOKEN`, `BALE_CHAT_ID` | Optional Bale delivery |

Save the file, then run `.\install.ps1`. The installer generates a missing database password, starts PostgreSQL and n8n, and publishes four workflows. The Telegram controller and delivery manager use local JavaScript nodes mounted from `n8n-nodes/`. Keep that folder with Compose. Keep `.env` private. For upgrades, retain it and back up any workflow edits before importing.

Open [n8n](http://localhost:5678) and create the owner account. For other platforms or a local proxy, see [setup options](docs/scheduling.md).

## First search

- **Telegram** — Send `/start` privately, choose a language, then **New topic**. Set a daily, weekly or twice-weekly schedule in Tehran time. Save and tap **Run now**. Check `/history` for progress and `/library` for summaries.
- **Browser** — Open the [research form](http://localhost:5678/form/academic-research-form), choose `preview` and submit. Find the report in **Executions → Build Research Report**. No message is sent.

<details>
<summary>Example form with a manual DOI</summary>

<img src="docs/images/form.png" width="360" alt="Research form with a solar forecasting topic, Persian translation and preview selected">

</details>

## Sources and limitations

Crossref, OpenAlex, DOAJ and Semantic Scholar provide general results. The workflow adds Europe PMC and ERIC by subject. IEEE Xplore and Scopus require credentials. Use **Sources → Manage topic sources** to pin databases, add journal ISSNs or supply article DOIs and links.

The evidence checks draw on [Article Finder](https://github.com/mk18dev/article-finder). They flag identity conflicts and retractions. Review the original papers and draft citations before relying on them.

## Contributing

Issues and pull requests are welcome. Please keep changes focused and describe what you changed and how you verified it.

## License

Released under the [MIT License](./LICENSE) © 2026 Farzad Taherzade.
