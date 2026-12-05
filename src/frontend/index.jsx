/**
 * frontend/index.jsx — ShipCheck issue panel (UI Kit, @forge/react).
 *
 * Reads the current issue from the panel context, asks the backend
 * resolver for the readiness score, and renders it with native
 * Atlassian UI Kit components — no custom CSS, no build step.
 *
 * States handled explicitly:
 *  - loading  -> Spinner
 *  - no issue context / backend error -> SectionMessage (error)
 *  - data     -> score, checklist, blockers, missing items, PRs
 *  - Teamwork Graph unavailable -> informational note, never a crash
 */

import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Box,
  Button,
  Heading,
  Inline,
  Link,
  List,
  ListItem,
  Lozenge,
  ProgressBar,
  SectionMessage,
  Spinner,
  Stack,
  Text,
} from '@forge/react';
import { invoke, view } from '@forge/bridge';

const CHECK_MARK = { pass: '✓', fail: '✗', na: '–' };

function verdictAppearance(tone) {
  if (tone === 'success') return 'success';
  if (tone === 'warning') return 'warning';
  return 'danger';
}

function CheckRow({ check }) {
  const mark = CHECK_MARK[check.status] || '–';
  return (
    <ListItem>
      <Text>
        {mark} {check.label} — {check.detail}
      </Text>
    </ListItem>
  );
}

const App = () => {
  const [state, setState] = useState({ phase: 'loading', issueKey: null, data: null, error: null });

  const load = async () => {
    setState((prev) => ({ ...prev, phase: 'loading', error: null }));
    try {
      const context = await view.getContext();
      const issueKey =
        (context && context.extension && context.extension.issue && context.extension.issue.key) || null;
      const cloudId = (context && context.cloudId) || null;
      if (!issueKey) {
        setState({
          phase: 'error',
          issueKey: null,
          data: null,
          error: 'ShipCheck could not determine which issue this panel belongs to. Open the panel from a Jira issue.',
        });
        return;
      }
      const data = await invoke('getReadiness', { issueKey, cloudId });
      if (data && data.error) {
        setState({ phase: 'error', issueKey, data: null, error: data.error });
        return;
      }
      setState({ phase: 'ready', issueKey, data, error: null });
    } catch (e) {
      setState({
        phase: 'error',
        issueKey: state.issueKey,
        data: null,
        error: `ShipCheck failed to load: ${e.message || 'unknown error'}. Please try refreshing the panel.`,
      });
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (state.phase === 'loading') {
    return (
      <Stack space="space.200">
        <Heading size="medium">ShipCheck — Release Readiness</Heading>
        <Inline alignBlock="center" space="space.100">
          <Spinner size="medium" />
          <Text>Checking release readiness…</Text>
        </Inline>
      </Stack>
    );
  }

  if (state.phase === 'error') {
    return (
      <Stack space="space.200">
        <Heading size="medium">ShipCheck — Release Readiness</Heading>
        <SectionMessage appearance="error" title="Could not load readiness">
          <Text>{state.error}</Text>
        </SectionMessage>
        <Button onClick={load}>Try again</Button>
      </Stack>
    );
  }

  const data = state.data;
  const { score, verdict, checks, blockers, missing } = data;

  return (
    <Stack space="space.200">
      <Heading size="medium">ShipCheck — Release Readiness</Heading>
      <Text>
        {data.issue.key} · {data.issue.summary}
      </Text>
      <Text>
        {data.issue.issueType}
        {data.issue.status ? ` · ${data.issue.status}` : ''}
        {data.issue.priority ? ` · ${data.issue.priority} priority` : ''}
      </Text>

      <Box>
        <Inline space="space.200" alignBlock="center">
          <Heading size="large">{score}/100</Heading>
          <Lozenge appearance={verdictAppearance(verdict.tone)}>{verdict.label}</Lozenge>
        </Inline>
      </Box>
      <ProgressBar value={score / 100} ariaLabel={`Release readiness ${score} out of 100`} />
      <Text>
        Score = weighted checks below. Rules with no data are excluded, never counted as failures.
      </Text>

      <Heading size="small">Readiness checklist</Heading>
      <List>
        {checks.map((check) => (
          <CheckRow key={check.id} check={check} />
        ))}
      </List>

      {blockers.length > 0 && (
        <Stack space="space.100">
          <Heading size="small">Blockers</Heading>
          <List>
            {blockers.map((b, i) => (
              <ListItem key={`${b.type}-${i}`}>
                <Text>{b.label}</Text>
              </ListItem>
            ))}
          </List>
        </Stack>
      )}

      {missing.length > 0 && (
        <Stack space="space.100">
          <Heading size="small">Still missing</Heading>
          <List>
            {missing.map((m) => (
              <ListItem key={m}>
                <Text>{m}</Text>
              </ListItem>
            ))}
          </List>
        </Stack>
      )}

      <Heading size="small">Code &amp; docs context</Heading>
      {data.pullRequests.length > 0 ? (
        <List>
          {data.pullRequests.map((pr, i) => (
            <ListItem key={pr.url || pr.title || i}>
              {pr.url ? (
                <Link href={pr.url}>
                  {pr.title} ({pr.state === 'UNKNOWN' ? 'state unknown' : pr.state.toLowerCase()})
                </Link>
              ) : (
                <Text>
                  {pr.title} ({pr.state === 'UNKNOWN' ? 'state unknown' : pr.state.toLowerCase()})
                </Text>
              )}
            </ListItem>
          ))}
        </List>
      ) : (
        <Text>No pull requests linked to this issue.</Text>
      )}
      {data.confluencePages.length > 0 && (
        <List>
          {data.confluencePages.map((page, i) => (
            <ListItem key={page.url || i}>
              <Link href={page.url}>{page.title}</Link>
            </ListItem>
          ))}
        </List>
      )}

      {data.teamworkGraph.status === 'unavailable' ? (
        <SectionMessage appearance="information" title="Teamwork Graph data unavailable">
          <Text>
            Pull-request context is shown from Jira remote links instead. {data.teamworkGraph.reason || ''}
          </Text>
        </SectionMessage>
      ) : (
        <Text>
          Pull-request context via Teamwork Graph ({data.teamworkGraph.source}).
        </Text>
      )}

      <Inline space="space.100">
        <Button appearance="primary" onClick={load}>
          Refresh score
        </Button>
      </Inline>
      <Text>Checked at {data.fetchedAt} · ShipCheck for Codegeist 2026</Text>
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
