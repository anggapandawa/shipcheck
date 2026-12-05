/**
 * jira.js — Jira REST API helpers (called from the Forge backend resolver
 * with api.asApp().requestJira, so they run with the app's permissions).
 *
 * All helpers are defensive: a failed secondary call returns a safe
 * fallback instead of throwing, so one flaky endpoint can never break
 * the whole panel.
 */

import { route } from '@forge/api';

const ISSUE_FIELDS =
  'summary,status,assignee,duedate,subtasks,issuelinks,labels,priority,issuetype,fixVersions,resolutiondate';

async function fetchJson(requestJira, routeObj) {
  const res = await requestJira(routeObj, { headers: { Accept: 'application/json' } });
  if (!res.ok) {
    throw new Error(`Jira request failed (${res.status}): ${routeObj.value}`);
  }
  return res.json();
}

/** Fetch the issue itself, normalised to the shape scoring.js expects. */
export async function fetchIssue(requestJira, issueKey) {
  const data = await fetchJson(
    requestJira,
    route`/rest/api/3/issue/${issueKey}?fields=${ISSUE_FIELDS}`,
  );
  const f = data.fields || {};
  return {
    id: data.id,
    key: data.key,
    summary: f.summary || '',
    status: (f.status && f.status.name) || 'Unknown',
    statusCategory: (f.status && f.status.statusCategory && f.status.statusCategory.key) || '',
    assignee: (f.assignee && f.assignee.displayName) || null,
    assigneeAccountId: (f.assignee && f.assignee.accountId) || null,
    duedate: f.duedate || null,
    labels: Array.isArray(f.labels) ? f.labels : [],
    priority: (f.priority && f.priority.name) || null,
    issueType: (f.issuetype && f.issuetype.name) || null,
    fixVersions: Array.isArray(f.fixVersions) ? f.fixVersions.map((v) => v.name) : [],
    rawSubtasks: Array.isArray(f.subtasks) ? f.subtasks : [],
    rawIssueLinks: Array.isArray(f.issuelinks) ? f.issuelinks : [],
  };
}

function normaliseSubtask(st) {
  const f = st.fields || {};
  return {
    key: st.key,
    summary: f.summary || '',
    status: (f.status && f.status.name) || 'Unknown',
  };
}

/**
 * Subtask statuses. Primary source: the JQL search (fresh statuses,
 * paginated). Fallback: the subtasks embedded in the issue response.
 */
export async function fetchSubtasks(requestJira, issueKey, embeddedSubtasks) {
  try {
    const jql = `parent = ${issueKey} ORDER BY key ASC`;
    const data = await fetchJson(
      requestJira,
      route`/rest/api/3/search/jql?jql=${jql}&fields=status,summary&maxResults=100`,
    );
    if (Array.isArray(data.issues)) {
      return data.issues.map(normaliseSubtask);
    }
  } catch (e) {
    // Fall through to the embedded subtasks — JQL endpoint differences
    // between Jira Cloud versions must not break the panel.
    console.warn(`ShipCheck: JQL subtask search failed, using embedded subtasks: ${e.message}`);
  }
  return (embeddedSubtasks || []).map(normaliseSubtask);
}

/**
 * Split issuelinks into linked issues (for the "resolved" rule) and
 * open blockers (for the "no open blockers" rule).
 * Relationship mapping uses the link type's outward/inward names:
 * "blocks" outward = this issue blocks the other; "is blocked by"
 * inward = the other issue blocks this one.
 */
export function splitIssueLinks(rawLinks) {
  const linkedIssues = [];
  const blockers = [];
  for (const link of rawLinks || []) {
    const type = link.type || {};
    const outward = link.outwardIssue;
    const inward = link.inwardIssue;
    const other = outward || inward;
    if (!other) continue;
    const otherFields = other.fields || {};
    const entry = {
      key: other.key,
      summary: otherFields.summary || '',
      status: (otherFields.status && otherFields.status.name) || 'Unknown',
      relationship: 'other',
    };
    if (outward && /block/i.test(type.outward || '')) {
      entry.relationship = 'blocks';
      linkedIssues.push(entry);
    } else if (inward && /blocked by/i.test(type.inward || '')) {
      entry.relationship = 'blocked-by';
      blockers.push(entry);
    } else if (outward) {
      entry.relationship = 'relates';
      linkedIssues.push(entry);
    } else {
      entry.relationship = 'relates';
      linkedIssues.push(entry);
    }
  }
  return { linkedIssues, blockers };
}

function isConfluenceUrl(url) {
  return /\/wiki\//i.test(url || '') || /confluence/i.test(url || '');
}

function isPullRequestUrl(url) {
  return /\/pull\/\d+/i.test(url || '') || /\/pull-requests\/\d+/i.test(url || '');
}

/**
 * Remote links: Confluence pages and PRs attached to the issue.
 * Used as the fallback evidence source when Teamwork Graph has no data.
 */
export async function fetchRemoteLinks(requestJira, issueKey) {
  try {
    const links = await fetchJson(requestJira, route`/rest/api/3/issue/${issueKey}/remotelink`);
    const confluencePages = [];
    const pullRequests = [];
    for (const link of Array.isArray(links) ? links : []) {
      const obj = link.object || {};
      const url = obj.url || '';
      const title = obj.title || obj.summary || url;
      if (isConfluenceUrl(url) || (link.application && /confluence/i.test(link.application.name || ''))) {
        confluencePages.push({ title, url });
      } else if (isPullRequestUrl(url)) {
        pullRequests.push({ title, url, state: 'UNKNOWN', source: 'remote-link' });
      }
    }
    return { confluencePages, pullRequests };
  } catch (e) {
    console.warn(`ShipCheck: remote links fetch failed: ${e.message}`);
    return { confluencePages: [], pullRequests: [] };
  }
}
