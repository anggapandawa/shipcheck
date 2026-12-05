# ShipCheck — Release Readiness for Jira

**Codegeist 2026 submission** · Category: **Apps for Software Teams** · Bonus target: **Best apps with Teamwork Graph integration**

ShipCheck is a Forge app that adds a **"ShipCheck — Release Readiness"** panel to every Jira issue. When a developer opens an epic, story, or bug, the panel shows a **0–100 readiness score**, a transparent checklist, the blockers, and exactly what is still missing before the issue is safe to ship — using live Jira data enriched with Teamwork Graph context (linked pull requests).

No AI/LLM calls, no external services, no paid APIs. Everything runs on free Forge + Jira APIs.

## How the score works (transparent, no black box)

| Rule | Weight | Source |
|---|---|---|
| All subtasks complete (partial credit) | 25 | Jira issue + JQL `parent = KEY` |
| All linked issues resolved (partial credit) | 20 | Jira `issuelinks` |
| Has an assignee | 10 | Jira issue |
| Has a due date | 10 | Jira issue |
| No open blockers (blocking links / `blocked` label) | 20 | Jira `issuelinks` + labels |
| Linked pull request merged | 10 | Teamwork Graph, fallback: Jira remote links |
| Linked Confluence page (spec / runbook) | 5 | Jira remote links |

Rules with no applicable data are marked **n/a and excluded** from the score — an issue is never punished for data that does not exist (e.g. an issue with no subtasks, or a team with no connected code tool).

**Verdicts:** ≥ 90 "Ready to ship" · 60–89 "Almost ready" · < 60 "Not ready".

## Demo

Three demo issues in the `ShipCheck Demo` project (KAN) show the panel across the whole range — the full walkthrough is in [`DEMO_SCRIPT.md`](DEMO_SCRIPT.md):

| Issue | Result |
|---|---|
| KAN-1 "Release checklist demo" | **53/100 — Not ready.** Assignee + due date set, but 1 of 2 subtasks still open, 0 of 2 linked issues resolved, no PR or Confluence page linked. |
| KAN-2 "Blocked story demo" | **0/100 — Not ready.** All seven checks fail: no assignee, no due date, open subtask, blocked by KAN-1. |
| KAN-6 "Release candidate — v1.0" | **100/100 — Ready to ship.** Subtasks 2/2 done, linked KAN-3 resolved, assignee + due date set, no open blockers, Confluence page linked ✓; PR rule n/a (remote link ke PR #1 yang sudah di-merge, merge state unknown). |

## Project structure

```
shipcheck/
├── manifest.yml                 # jira:issuePanel (UI Kit, render: native) + resolver function
├── package.json                 # @forge/react, @forge/api, @forge/resolver, @forge/bridge
├── src/
│   ├── frontend/index.jsx       # UI Kit panel (score, checklist, blockers, PRs)
│   ├── resolvers/index.js       # getReadiness resolver: fetch -> merge -> score
│   └── lib/
│       ├── scoring.js           # pure scoring rules (unit-tested, no Forge deps)
│       ├── jira.js              # Jira REST helpers (issue, subtasks, links, remote links)
│       └── teamworkGraph.js     # Teamwork Graph client (curated query, best-effort)
├── README.md  IDEA.md  DEMO_SCRIPT.md
```

## Teamwork Graph integration

The app queries the Teamwork Graph API (Preview, Oct 2026) with the curated query `jiraWorkItemLinkedExternalPullRequests(id: ID!)` via `api.asUser().requestTeamworkGraph()` — the only documented backend path (there is no supported `asApp()` path). It runs as the viewing user and needs the scopes `read:graph:issue:jira` and `read:graph:pull-request:external` (declared in `manifest.yml`; a site admin grants them at install).

**Graceful fallback:** the graph is in Preview and scopes may not be granted. Any graph failure returns an "unavailable" state; the panel then shows PR context from Jira remote links instead and says so — it never crashes and the score still works from Jira data alone.

## Setup (for aa — requires your Atlassian account)

### 1. Prerequisites (free, no payment)

- An Atlassian account + a free **cloud developer site** (https://go.atlassian.com/cloud-dev) **or** a demo site (created later via `forge install --demo-site`, active 90 days).
- Node.js 22.23.4+ or 24.22.1+ and npm. This sandbox already has Node v24.22.1, npm 10.9.4, Forge CLI 16.0.0.
- A Devpost account + click "Join Hackathon" at https://codegeist2026.devpost.com/.

### 2. Log in to Forge (aa only — needs your API token)

1. Create an API token **with scopes** at https://id.atlassian.com/manage-profile/security/api-tokens → *Create API token with scopes* → app **Forge** → copy the token.
2. In this directory:
   ```bash
   cd shipcheck
   forge login        # enter your Atlassian email + the token
   ```

### 3. Register the app id (one-time)

`forge create` could not run in this sandbox because it needs a login. The `manifest.yml` currently holds a placeholder app id. After login, run:

```bash
forge register
```

This writes the real app ARI into `manifest.yml`. (Alternatively, re-scaffold with `forge create --template jira-issue-panel-ui-kit` and copy `src/` + `manifest.yml` scopes over — same result.)

### 4. Deploy & install

```bash
npm install
forge deploy                  # deploys to the development environment
forge install                 # pick your site; or: forge install --demo-site
forge tunnel                  # optional: live iteration with hot reload + logs
```

For judging, deploy production and create the installation link:

```bash
forge deploy -e production
forge install -e production   # install the production version on the demo site
```

Then in the **Atlassian Developer Console** → your app → **Distribution** → Edit → **Sharing** (anyone with the link) → fill in Company/Department, support contact, and a privacy-policy URL → copy the **installation link**. Paste that link into the Devpost submission form. The app has **no license block** in the manifest on purpose — a licensed app cannot be shared via installation link.

> Do **not** also chase the "Best Marketplace Published App" bonus: publishing to Marketplace disables the installation link. The two are mutually exclusive.

### 5. Test checklist (demo site)

1. Open a Jira issue that has subtasks, a linked issue, an assignee, and a due date → score should be high, checklist mostly ✓.
2. Open an issue with an open "blocked by" link and no assignee → score drops, blockers listed.
3. Open an issue on a site without Teamwork Graph scopes granted → panel shows the "Teamwork Graph data unavailable" note and still scores from Jira data.
4. Click **Refresh score** → score reloads.

## Validation done without login (5 Dec 2026)

| Check | Result |
|---|---|
| `npm install` | ✅ 415 packages installed |
| `node --check` on all 4 backend JS files | ✅ parse OK |
| `esbuild --bundle` on `src/frontend/index.jsx` | ✅ bundles clean (10 KB) |
| Scoring unit cases (perfect / messy / minimal / unknown-PR) | ✅ 100 / 13 / 89 / 100, verdicts + n/a rules correct |
| `manifest.yml` YAML parse + modules/scopes | ✅ `jira:issuePanel` + `function`; 5 scopes |
| `forge lint` | ❌ **blocked — requires `forge login`** (CLI 16 refuses without login) |
| `forge create` | ❌ **blocked — requires login + Developer Space** |
| `forge deploy` / `forge install` | ❌ **blocked — requires login + site** |

## Submit (Devpost, before Wed 23 Dec 2026 03:00 WIB)

1. Installation link (see step 4 above).
2. Demo video < 5 minutes, public on YouTube (see `DEMO_SCRIPT.md`).
3. Category: **Apps for Software Teams**; bonus: **Best apps with Teamwork Graph integration**.
4. Text description + explanation of how the app meets the technology requirement (see `IDEA.md`).
5. All submission material in English.

## Notes / known limits

- Teamwork Graph is in **Preview**: curated-query field names may evolve; the client retries with progressively smaller field selections and degrades gracefully.
- The PR "merged" signal needs a connected code tool (e.g. GitHub for Jira) or the graph; without either, the rule is n/a.
- Forge LLM is intentionally **not** used (no free credits from Codegeist; every call is billed).
