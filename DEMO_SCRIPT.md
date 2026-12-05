# ShipCheck — Demo Video Script (< 5 minutes)

**Format:** Screen recording with voiceover, English, public on YouTube.
**Total target:** ~4 minutes. No third-party trademarks in frame beyond Atlassian/Jira itself; no copyrighted music — voiceover only.
**Setup before recording:** demo site with three prepared Jira issues (see scenes), ShipCheck installed, Teamwork Graph scopes granted on the site.

---

## Scene 0 — Hook (0:00–0:25, ~25s)

**On screen:** Jira board, release day. Cursor hovers over an issue.
**Narration:**
> "Release day. Someone asks: are we ready to ship? Today, the answer is a feeling — a status meeting, from memory. ShipCheck turns it into a number, right where the work already lives."

## Scene 1 — The problem, in one issue (0:25–1:00, ~35s)

**On screen:** Open a messy issue — open subtasks, an unresolved linked issue, no assignee, a blocking link.
**Narration:**
> "This story looks fine on the board. But two subtasks are still open, a linked bug isn't resolved, nobody owns it, and another ticket blocks it. Nothing in Jira tells you that at a glance — until now."

## Scene 2 — The panel: score, checklist, blockers (1:00–2:20, ~80s)

**On screen:** Open the ShipCheck panel on the same issue. Score ~13/100, "Not ready". Scroll through the checklist (✓/✗ per rule with weights), the Blockers list, and "Still missing".
**Narration:**
> "ShipCheck scores every issue from zero to one hundred. Subtasks, linked issues, assignee, due date, open blockers, merged pull requests, linked docs — each rule has a weight, and you can see exactly why the score is what it is. Rules with no data are excluded, never counted as failures. And here is the important part: it doesn't just give you a number, it tells you what to do next."

**On screen:** Fix one thing live — assign the issue, or resolve one subtask — click **Refresh score**, score goes up.
**Narration:**
> "Fix something, refresh, and the score moves. The panel is live data, not a screenshot."

## Scene 3 — A ready issue + Teamwork Graph context (2:20–3:20, ~60s)

**On screen:** Open a second, healthy issue. Score 90+, "Ready to ship". Point at the merged PR in the "Code & docs context" section.
**Narration:**
> "Here's the same panel on a story that is actually ready. And this is where Teamwork Graph comes in: ShipCheck asks the graph which pull requests belong to this issue — even when the issue key isn't in the PR title — and a merged PR counts toward readiness. Jira knows the work; the graph knows the code. Together, they answer the release question."

## Scene 4 — Graceful fallback (3:20–3:50, ~30s)

**On screen:** Open a third issue on a project/site where the graph returns nothing (or briefly show the informational note). Panel still scores from Jira data.
**Narration:**
> "And if the graph has no data — or its permissions aren't granted — ShipCheck says so, falls back to Jira's own links, and keeps scoring. A missing integration never breaks the panel."

## Scene 5 — Close (3:50–4:10, ~20s)

**On screen:** Back to the board; ShipCheck panel open on an issue, score visible.
**Narration:**
> "ShipCheck: release readiness as a number, on every Jira issue, built on Forge with the Teamwork Graph. So teams ship with confidence — because they can see that they're ready. Thank you."

---

## Recording checklist

- [ ] Demo site ready; 3 issues prepared (messy / ready / no-graph-data)
- [ ] ShipCheck installed from production; installation link tested in a clean browser profile
- [ ] 1080p screen recording, system audio off, voiceover recorded clean
- [ ] Captions/subtitles in English (YouTube auto-captions, then corrected)
- [ ] Upload as **Public** to YouTube; paste the link into the Devpost form
- [ ] Keep the final cut **under 5:00** (target ~4:10)
