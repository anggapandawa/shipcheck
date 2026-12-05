/**
 * teamworkGraph.js — Teamwork Graph API client (Preview, Oct 2026).
 *
 * Documented facts (Atlassian docs, verified 5 Dec 2026):
 * - The Teamwork Graph API is GraphQL, queried from a Forge backend with
 *   `api.asUser().requestTeamworkGraph(query, variables)`.
 *   There is NO supported asApp() path — calls always run as the user.
 * - New apps must use curated queries (typed root fields) or persisted
 *   Cypher queries. Raw `cypherQuery` sent at request time is refused.
 * - Every operation needs a name shaped `[company]_[operation]`
 *   (company >= 3 chars, operation >= 4).
 * - The curated query `jiraWorkItemLinkedExternalPullRequests(id: ID!)`
 *   returns pull requests already associated with a Jira work item
 *   (e.g. via the GitHub for Jira integration), even when the issue key
 *   does not appear in the PR title.
 * - Required scopes (declared in manifest.yml):
 *   `read:graph:issue:jira`, `read:graph:pull-request:external`.
 *
 * This module is deliberately best-effort: the API is in Preview, the
 * exact PR field set may evolve, and an admin may not have granted the
 * scopes. ANY failure returns `{ status: 'unavailable', reason }` and
 * the caller falls back to Jira remote-link evidence — the panel must
 * never crash because the graph is unreachable.
 */

const OP_NAME = 'shipcheck_linkedPullRequests';

/** Work-item ARI: ari:cloud:jira:<cloudId>:issue/<issueId> */
export function workItemAri(cloudId, issueId) {
  return `ari:cloud:jira:${cloudId}:issue/${issueId}`;
}

function normaliseState(raw) {
  const s = String(raw || '').toUpperCase();
  if (s === 'MERGED') return 'MERGED';
  if (s === 'OPEN') return 'OPEN';
  if (s === 'DECLINED' || s === 'CLOSED' || s === 'ABANDONED') return 'DECLINED';
  return 'UNKNOWN';
}

/** Walk a GraphQL response defensively and pull out PR nodes. */
function extractPullRequests(data) {
  if (!data || typeof data !== 'object') return [];
  const root = data.jiraWorkItemLinkedExternalPullRequests || data;
  const edges = root.edges || root.nodes || [];
  if (!Array.isArray(edges)) return [];
  return edges
    .map((edge) => edge.node || edge)
    .filter(Boolean)
    .map((node) => ({
      title: node.title || node.displayName || node.name || node.id || 'Pull request',
      url: node.url || node.webUrl || null,
      state: normaliseState(node.state || node.status),
      source: 'teamwork-graph',
    }));
}

function hasGraphQlErrors(result) {
  return Array.isArray(result.errors) && result.errors.length > 0;
}

/**
 * Query linked PRs for one Jira work item.
 * Returns:
 *   { status: 'ok', pullRequests: [...] }            — graph answered
 *   { status: 'empty', pullRequests: [] }            — graph answered, no PRs
 *   { status: 'unavailable', reason, pullRequests: [] } — anything failed
 */
export async function fetchLinkedPullRequests(requestTeamworkGraph, { cloudId, issueId }) {
  if (!cloudId || !issueId) {
    return {
      status: 'unavailable',
      reason: 'Teamwork Graph needs the site cloudId, which was not in the panel context.',
      pullRequests: [],
    };
  }

  const id = workItemAri(cloudId, issueId);

  // Field sets, richest first. The Preview schema may not expose every
  // field yet; if the rich query errors, retry with a smaller selection
  // instead of giving up entirely.
  const attempts = [
    `query ${OP_NAME}($id: ID!) {
      jiraWorkItemLinkedExternalPullRequests(id: $id) {
        edges { node { id title url state } }
      }
    }`,
    `query ${OP_NAME}($id: ID!) {
      jiraWorkItemLinkedExternalPullRequests(id: $id) {
        edges { node { id title url } }
      }
    }`,
    `query ${OP_NAME}($id: ID!) {
      jiraWorkItemLinkedExternalPullRequests(id: $id) {
        edges { node { id } }
      }
    }`,
  ];

  let lastError = null;
  for (const query of attempts) {
    try {
      const result = await requestTeamworkGraph(query, { id });
      if (hasGraphQlErrors(result)) {
        lastError = new Error(result.errors.map((e) => e.message || JSON.stringify(e)).join('; '));
        continue;
      }
      const pullRequests = extractPullRequests(result.data);
      return pullRequests.length > 0
        ? { status: 'ok', pullRequests }
        : { status: 'empty', pullRequests: [] };
    } catch (e) {
      lastError = e;
    }
  }

  return {
    status: 'unavailable',
    reason: `Teamwork Graph query failed: ${lastError ? lastError.message : 'unknown error'}. ` +
      'The graph may be disabled on this site, the scopes may not be granted, or the Preview API changed.',
    pullRequests: [],
  };
}
