# Privacy Policy — ShipCheck

Last updated: 5 December 2026.

ShipCheck is a Jira issue panel (Atlassian Forge app) that scores how ready a
Jira issue is to ship, on a scale of 0–100. This policy explains what data
the app reads and what it does with it.

## What the app reads

When you open the ShipCheck panel on a Jira issue, the app reads the
following data about **that issue only**, through the Jira and Teamwork
Graph APIs, using the permissions granted at install time:

- Issue details: key, summary, status, issue type, priority, assignee,
  due date, fix versions.
- Subtasks of the issue (their status).
- Linked issues and "blocked by" links.
- Remote links on the issue (linked pull requests and Confluence pages).
- Pull requests linked to the issue via the Teamwork Graph API, when the
  graph is available and its scopes are granted.

## What the app does with the data

- The data is used **only** to compute the readiness score and the
  checklist shown in the panel.
- The app **does not store** issue data on any server of its own. Scores
  are computed on demand each time the panel is opened or refreshed.
- The app **does not send** any data to any third-party server, analytics
  service, or advertiser.
- The app does **not** track users, show ads, or share data with anyone.

## Data retention

ShipCheck keeps no copy of your Jira data. Nothing is retained after the
panel closes, except the standard logs Atlassian keeps for Forge apps
(e.g. function invocations), which ShipCheck does not control.

## Contact

Questions about this policy: anggapandawa05@gmail.com
