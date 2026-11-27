# Runbook: Security operations and the manual procedure

Feature 33 (BPA-SECURITY-OPERATIONS), FR-008 and FR-009. No row of this
feature is enabled in FIRST_SCHOOL_PORTAL_V1; this runbook applies once a
profile enables one.

## The boundary

BrightPath security operations (visitor entries, guard rounds, incident
records and facility work orders) record what staff did. The product
**does not replace** the school's physical access control, evacuation,
headcount or emergency authority:

- registering a visitor opens no door, grants no account, role, session or
  permission, and is not a clearance: it records that staff performed the
  school's entry procedure;
- a guard round is "N of M checkpoints observed"; the server marks a round
  completed only from qualifying observations, never from sync time;
- an incident record is an allegation; it computes no risk or dangerousness
  and contacts no police or authority (that is a separate human act);
- closing a work order never declares a site safe; only the safety authority's
  separately recorded decision does.

No operation is an emergency control.

## When the app cannot confirm physical state

Whenever connectivity or a backend dependency is unavailable the portal and
the native app show only:

> The app cannot confirm this. Follow your school's manual procedure.

They never show "all clear", "evacuation complete", a completed headcount or
completed access control, in any status, badge, summary or notification.

## Entries

### Outage during drill - manual procedure

1. Staff follow the school's paper procedure (registers, roll call, assembly
   point). Do not wait for the app.
2. After recovery, capture resumes; nothing is back-filled as completed.
3. A round left incomplete stays incomplete; the supervisor decides.

### Round shows incomplete after sync

Check the observation provenance (captured offline, no location, late). The
completion rule is the school's configuration; the server does not complete a
round from late or no-fix captures unless the rule allows it.

### Visitor over-collection discovered

Identity fields beyond name and purpose are stored only when the school's
entry procedure names them. Stop the procedure version that over-collects and
escalate to the owner; do not copy values into tickets or receipts.

### Incident evidence access question

Evidence is readable only by current incident actors (reporter, assigned
handler and reviewers added by a `security.incident.review` holder in the same
school), only until lawful retention expires absent a legal hold. Support
tooling sees counts and states, never evidence content.
