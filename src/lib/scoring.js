/**
 * scoring.js — Pure, testable release-readiness scoring for ShipCheck.
 *
 * Every rule is transparent: each check has a weight, a value 0..1
 * (partial credit where it makes sense), and a human-readable detail.
 * Rules with no applicable data are marked "na" and excluded from the
 * denominator, so an issue is never punished for data that does not exist.
 *
 * Input shape:
 * {
 *   issue:        { key, summary, status, assignee, duedate, labels[] },
 *   subtasks:     [ { key, summary, status } ],
 *   linkedIssues: [ { key, summary, status, relationship } ],
 *                  relationship: 'blocks' | 'blocked-by' | 'relates' | 'other'
 *   blockers:     [ { key, summary, status } ],  // open "blocked by" links
 *   pullRequests: [ { title, url, state } ] | null,  // null = no PR data at all
 *                  state: 'MERGED' | 'OPEN' | 'DECLINED' | 'UNKNOWN'
 *   confluencePages: [ { title, url } ],
 * }
 *
 * Output: { score (0-100), verdict, checks[], blockers[], missing[] }
 */

export const VERDICTS = {
  READY: { label: 'Ready to ship', tone: 'success', min: 90 },
  ALMOST: { label: 'Almost ready', tone: 'warning', min: 60 },
  NOT_READY: { label: 'Not ready', tone: 'danger', min: 0 },
};

export function verdictFor(score) {
  if (score >= VERDICTS.READY.min) return VERDICTS.READY;
  if (score >= VERDICTS.ALMOST.min) return VERDICTS.ALMOST;
  return VERDICTS.NOT_READY;
}

function isDoneStatus(statusName) {
  if (!statusName) return false;
  const s = String(statusName).toLowerCase();
  return s === 'done' || s === 'closed' || s === 'resolved' || s === 'complete' || s === 'completed';
}

export function computeReadiness(input) {
  const {
    issue = {},
    subtasks = [],
    linkedIssues = [],
    blockers = [],
    pullRequests = null,
    confluencePages = [],
  } = input;

  const checks = [];
  const blockersOut = [];
  const missing = [];

  const labels = Array.isArray(issue.labels) ? issue.labels : [];
  const hasBlockedLabel = labels.some((l) => String(l).toLowerCase() === 'blocked');

  // --- Rule 1: subtasks complete (weight 25, partial credit) ---
  if (subtasks.length > 0) {
    const done = subtasks.filter((t) => isDoneStatus(t.status)).length;
    const value = done / subtasks.length;
    checks.push({
      id: 'subtasks',
      label: 'All subtasks complete',
      weight: 25,
      value,
      status: value === 1 ? 'pass' : 'fail',
      detail: `${done} of ${subtasks.length} subtasks done`,
    });
    if (value < 1) {
      missing.push(`${subtasks.length - done} subtask(s) still open`);
      subtasks
        .filter((t) => !isDoneStatus(t.status))
        .slice(0, 5)
        .forEach((t) =>
          blockersOut.push({ type: 'subtask', label: `Subtask ${t.key} is ${t.status}`, key: t.key }),
        );
    }
  } else {
    checks.push({
      id: 'subtasks',
      label: 'All subtasks complete',
      weight: 25,
      value: null,
      status: 'na',
      detail: 'No subtasks on this issue',
    });
  }

  // --- Rule 2: linked issues resolved (weight 20, partial credit) ---
  // Blockers are judged by rule 5, so exclude them here.
  const nonBlockerLinks = linkedIssues.filter((l) => l.relationship !== 'blocked-by');
  if (nonBlockerLinks.length > 0) {
    const resolved = nonBlockerLinks.filter((l) => isDoneStatus(l.status)).length;
    const value = resolved / nonBlockerLinks.length;
    checks.push({
      id: 'linked-issues',
      label: 'All linked issues resolved',
      weight: 20,
      value,
      status: value === 1 ? 'pass' : 'fail',
      detail: `${resolved} of ${nonBlockerLinks.length} linked issues resolved`,
    });
    if (value < 1) {
      missing.push(`${nonBlockerLinks.length - resolved} linked issue(s) unresolved`);
      nonBlockerLinks
        .filter((l) => !isDoneStatus(l.status))
        .slice(0, 5)
        .forEach((l) =>
          blockersOut.push({ type: 'linked-issue', label: `Linked issue ${l.key} is ${l.status}`, key: l.key }),
        );
    }
  } else {
    checks.push({
      id: 'linked-issues',
      label: 'All linked issues resolved',
      weight: 20,
      value: null,
      status: 'na',
      detail: 'No linked issues on this issue',
    });
  }

  // --- Rule 3: has assignee (weight 10) ---
  const hasAssignee = Boolean(issue.assignee);
  checks.push({
    id: 'assignee',
    label: 'Has an assignee',
    weight: 10,
    value: hasAssignee ? 1 : 0,
    status: hasAssignee ? 'pass' : 'fail',
    detail: hasAssignee ? `Assigned to ${issue.assignee}` : 'No one is assigned',
  });
  if (!hasAssignee) missing.push('Assign an owner');

  // --- Rule 4: has due date (weight 10) ---
  const hasDueDate = Boolean(issue.duedate);
  checks.push({
    id: 'due-date',
    label: 'Has a due date',
    weight: 10,
    value: hasDueDate ? 1 : 0,
    status: hasDueDate ? 'pass' : 'fail',
    detail: hasDueDate ? `Due ${issue.duedate}` : 'No due date set',
  });
  if (!hasDueDate) missing.push('Set a due date');

  // --- Rule 5: no open blockers (weight 20) ---
  const openBlockers = blockers.filter((b) => !isDoneStatus(b.status));
  const blocked = openBlockers.length > 0 || hasBlockedLabel;
  checks.push({
    id: 'blockers',
    label: 'No open blockers',
    weight: 20,
    value: blocked ? 0 : 1,
    status: blocked ? 'fail' : 'pass',
    detail: blocked
      ? hasBlockedLabel && openBlockers.length === 0
        ? 'Issue is labelled "blocked"'
        : `${openBlockers.length} blocking issue(s) still open`
      : 'Nothing is blocking this issue',
  });
  if (blocked) {
    missing.push('Resolve open blockers');
    openBlockers.forEach((b) =>
      blockersOut.push({ type: 'blocker', label: `Blocked by ${b.key} (${b.status})`, key: b.key }),
    );
    if (hasBlockedLabel && openBlockers.length === 0) {
      blockersOut.push({ type: 'blocker', label: 'Issue carries the "blocked" label', key: issue.key });
    }
  }

  // --- Rule 6: linked PR merged (weight 10) ---
  // pullRequests === null means we have NO pull-request data at all
  // (no Teamwork Graph data and no dev-tool remote links) -> rule is n/a,
  // never a fail: the team may simply not use a connected code tool.
  if (pullRequests === null) {
    checks.push({
      id: 'pull-request',
      label: 'Linked pull request merged',
      weight: 10,
      value: null,
      status: 'na',
      detail: 'No pull request data available (connect a code tool or Teamwork Graph)',
    });
  } else if (pullRequests.length === 0) {
    checks.push({
      id: 'pull-request',
      label: 'Linked pull request merged',
      weight: 10,
      value: 0,
      status: 'fail',
      detail: 'No pull request linked to this issue',
    });
    missing.push('Link a pull request');
  } else {
    const merged = pullRequests.filter((pr) => pr.state === 'MERGED').length;
    const known = pullRequests.filter((pr) => pr.state !== 'UNKNOWN').length;
    if (merged > 0) {
      checks.push({
        id: 'pull-request',
        label: 'Linked pull request merged',
        weight: 10,
        value: 1,
        status: 'pass',
        detail: `${merged} of ${pullRequests.length} linked PR(s) merged`,
      });
    } else if (known === 0) {
      // PRs exist but we cannot tell their state (e.g. remote links only).
      checks.push({
        id: 'pull-request',
        label: 'Linked pull request merged',
        weight: 10,
        value: null,
        status: 'na',
        detail: `${pullRequests.length} PR(s) linked, but merge state is unknown`,
      });
    } else {
      checks.push({
        id: 'pull-request',
        label: 'Linked pull request merged',
        weight: 10,
        value: 0,
        status: 'fail',
        detail: `${pullRequests.length} linked PR(s), none merged yet`,
      });
      missing.push('Merge the linked pull request');
      pullRequests
        .filter((pr) => pr.state !== 'MERGED')
        .slice(0, 3)
        .forEach((pr) =>
          blockersOut.push({ type: 'pull-request', label: `PR "${pr.title}" is ${pr.state.toLowerCase()}`, url: pr.url }),
        );
    }
  }

  // --- Rule 7: Confluence page linked (weight 5) ---
  const hasDocs = confluencePages.length > 0;
  checks.push({
    id: 'confluence',
    label: 'Linked Confluence page',
    weight: 5,
    value: hasDocs ? 1 : 0,
    status: hasDocs ? 'pass' : 'fail',
    detail: hasDocs
      ? `${confluencePages.length} Confluence page(s) linked`
      : 'No spec, runbook or decision page linked',
  });
  if (!hasDocs) missing.push('Link a Confluence spec or runbook');

  // --- Score: weighted mean over applicable rules only ---
  const applicable = checks.filter((c) => c.status !== 'na');
  const totalWeight = applicable.reduce((sum, c) => sum + c.weight, 0);
  const earned = applicable.reduce((sum, c) => sum + c.weight * c.value, 0);
  const score = totalWeight > 0 ? Math.round((earned / totalWeight) * 100) : 0;

  // Dedupe blockers by key: one issue can be linked several times
  // (e.g. "relates to" + "blocks"), but it should be listed once.
  const seenBlockerKeys = new Set();
  const dedupedBlockers = blockersOut.filter((b) => {
    const k = b.key || b.label;
    if (seenBlockerKeys.has(k)) return false;
    seenBlockerKeys.add(k);
    return true;
  });

  return {
    score,
    verdict: verdictFor(score),
    checks,
    blockers: dedupedBlockers,
    missing,
  };
}
