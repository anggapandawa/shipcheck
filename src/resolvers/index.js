/**
 * resolvers/index.js — Forge backend for ShipCheck.
 *
 * One resolver, `getReadiness`, invoked from the issue panel:
 *   1. Reads the Jira issue + subtasks + linked issues + remote links
 *      via the Jira REST API (asApp — the app's own permissions).
 *   2. Best-effort: reads linked pull requests from the Teamwork Graph
 *      API (asUser — the viewing user's permissions; see
 *      src/lib/teamworkGraph.js). Any graph failure degrades gracefully
 *      to Jira remote-link evidence; the panel never crashes.
 *   3. Scores release readiness with the transparent rules in
 *      src/lib/scoring.js and returns everything the panel renders.
 *
 * Errors are returned as data ({ error }), never thrown, so the UI can
 * show a friendly message instead of a blank panel.
 */

import Resolver from '@forge/resolver';
import api, { route } from '@forge/api';
import { computeReadiness } from '../lib/scoring.js';
import { fetchIssue, fetchSubtasks, splitIssueLinks, fetchRemoteLinks } from '../lib/jira.js';
import { fetchLinkedPullRequests } from '../lib/teamworkGraph.js';

const resolver = new Resolver();

resolver.define('getReadiness', async (req) => {
  const { issueKey, cloudId } = (req && req.payload) || {};

  if (!issueKey) {
    return { error: 'No issue key was provided. Open this panel from a Jira issue.' };
  }

  try {
    const requestJira = api.asApp().requestJira;

    // --- Jira data (authoritative for the score) ---
    const issue = await fetchIssue(requestJira, issueKey);
    const [subtasks, remote] = await Promise.all([
      fetchSubtasks(requestJira, issueKey, issue.rawSubtasks),
      fetchRemoteLinks(requestJira, issueKey),
    ]);
    const { linkedIssues, blockers } = splitIssueLinks(issue.rawIssueLinks);

    // --- Teamwork Graph data (best-effort enrichment) ---
    let twg = { status: 'unavailable', reason: 'Teamwork Graph was not queried.', pullRequests: [] };
    try {
      twg = await fetchLinkedPullRequests(
        (query, variables) => api.asUser().requestTeamworkGraph(query, variables),
        { cloudId, issueId: issue.id },
      );
    } catch (e) {
      twg = {
        status: 'unavailable',
        reason: `Teamwork Graph call failed: ${e.message}`,
        pullRequests: [],
      };
    }

    // Merge PR evidence: graph data first, remote links fill gaps.
    // pullRequests === null means "no PR data from any source" — the
    // scoring rule then reports n/a instead of failing the issue.
    let pullRequests;
    if (twg.status === 'ok' || twg.status === 'empty') {
      const byKey = new Map();
      for (const pr of [...twg.pullRequests, ...remote.pullRequests]) {
        byKey.set(pr.url || pr.title, pr);
      }
      pullRequests = [...byKey.values()];
    } else if (remote.pullRequests.length > 0) {
      pullRequests = remote.pullRequests;
    } else {
      pullRequests = null;
    }

    const result = computeReadiness({
      issue,
      subtasks,
      linkedIssues,
      blockers,
      pullRequests,
      confluencePages: remote.confluencePages,
    });

    return {
      issue: {
        key: issue.key,
        summary: issue.summary,
        status: issue.status,
        issueType: issue.issueType,
        priority: issue.priority,
        assignee: issue.assignee,
        duedate: issue.duedate,
        fixVersions: issue.fixVersions,
      },
      score: result.score,
      verdict: result.verdict,
      checks: result.checks,
      blockers: result.blockers,
      missing: result.missing,
      pullRequests: pullRequests || [],
      confluencePages: remote.confluencePages,
      teamworkGraph: {
        status: twg.status,
        reason: twg.reason || null,
        source: twg.status === 'ok' || twg.status === 'empty' ? 'teamwork-graph' : 'jira-remote-links',
      },
      fetchedAt: new Date().toISOString(),
    };
  } catch (e) {
    console.error(`ShipCheck: getReadiness failed for ${issueKey}: ${e.message}`);
    return {
      error:
        `Could not load release readiness for ${issueKey}. ` +
        `The Jira API returned an error (${e.message}). Check that the app has the read:jira-work scope and try again.`,
    };
  }
});

export const handler = resolver.getDefinitions();
