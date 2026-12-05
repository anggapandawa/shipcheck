# ShipCheck — Idea One-Pager (Codegeist 2026)

## The problem

Every software team has lived this: release day arrives, someone asks "are we ready to ship?", and nobody can answer with confidence. The truth is scattered — subtasks in Jira, a blocking ticket someone forgot, a pull request that was never merged, a spec in Confluence nobody linked. Release readiness today is a feeling, checked in a meeting, from memory. That is how unfinished work ships and how releases slip.

## The solution

**ShipCheck** is a Forge app that puts a **Release Readiness score (0–100)** directly on every Jira issue, in an issue panel the team already opens every day. One glance answers the question:

- A big score + verdict: **Ready to ship / Almost ready / Not ready**
- A transparent checklist — every rule, its weight, and its live status
- The **blockers** (open blocking links, unfinished subtasks, unmerged PRs)
- **What's still missing** — the exact next actions

The score is computed from live data, not vibes: subtask completion, linked-issue resolution, assignee, due date, open blockers, merged PRs, and linked Confluence pages. Rules with no data are excluded, never counted as failures.

## Teamwork Graph — the context layer

Jira alone cannot see code. ShipCheck queries the **Teamwork Graph API** (Preview) with the curated query `jiraWorkItemLinkedExternalPullRequests` to find pull requests associated with the issue — even when the issue key never appears in the PR title — and counts a merged PR toward readiness. That is the "context" in the Codegeist theme: *the graph connects work to code, so the team ships with confidence*. If the graph is unavailable or its scopes are not granted, the panel degrades gracefully to Jira remote links and says so — the score never breaks.

## Category & bonus

- **Category:** Apps for Software Teams — it gives dev teams the context to ship with confidence.
- **Bonus target:** **Best apps with Teamwork Graph integration** ($1,500 × 6). Deliberately **not** targeting Best Marketplace Published App: publishing to Marketplace disables the installation link the judges need, so the two are mutually exclusive.

## Why it wins — mapped to the 5 judging criteria (20% each)

1. **Technological Implementation (20%)** — A real, working Forge app: `jira:issuePanel` (UI Kit, native render) + backend resolver, live Jira REST calls (`asApp`), Teamwork Graph GraphQL (`asUser`, curated query, progressive field fallback), and a pure, unit-tested scoring engine. Non-trivial, no hardcoded demo path — the score changes with the real issue data.
2. **Design (20%)** — Native Atlassian UI Kit throughout (no custom CSS): score, progress bar, verdict lozenge, checklist, blockers, and a graceful "graph unavailable" state. It looks and feels like Jira itself, and it works on any issue, not just a prepared one.
3. **Potential Impact (20%)** — Every team shipping software from Jira hits this problem every release. The fix is a 10-second glance instead of a status meeting, and it catches the exact failure modes (forgotten blocker, unmerged PR, missing owner) that cause bad releases. The audience is every Jira Software team.
4. **Innovation / Idea (20%)** — Release readiness as a live, explainable score *inside* the issue — combining Jira work data with Teamwork Graph code context — is not a standard Jira view. The transparent, weighted rules (with n/a exclusion) make the score trustworthy instead of a black-box number.
5. **Presentation (20%)** — The demo video (see `DEMO_SCRIPT.md`, < 5 min) shows the panel live on three real issues — ready, almost ready, not ready — plus the Teamwork Graph fallback, end to end, with the problem and the audience stated up front.

## Tech summary

- **Platform:** Atlassian Forge, Node.js 24 runtime, UI Kit (`@forge/react`)
- **Modules:** `jira:issuePanel`, `function` (resolver)
- **APIs:** Jira REST API v3 (`requestJira`), Teamwork Graph GraphQL API (`requestTeamworkGraph`, curated query)
- **Scopes:** `read:jira-work`, `read:jira-user`, `read:graph:issue:jira`, `read:graph:pull-request:external`, `read:graph:page:confluence`
- **No:** Forge LLM (no free credits; billed per call), external services, paid APIs, stored credentials

## Status

Built end-to-end in the sandbox on 5 Dec 2026: scaffold, panel, scoring engine, Jira + Teamwork Graph clients, and docs are complete and validated as far as possible without login (`npm install` ✅, bundle ✅, scoring tests ✅). Remaining steps need aa: `forge login` → `forge register` → `forge deploy` → install on a demo site → production deploy + installation link → demo video → Devpost submit before **23 Dec 2026 03:00 WIB**.
