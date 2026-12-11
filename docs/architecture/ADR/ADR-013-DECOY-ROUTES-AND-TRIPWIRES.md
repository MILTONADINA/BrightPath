# ADR-013: Decoy routes, canary records and canary tokens (tripwires)

- **Status:** Proposed. Delegated decision (2026-12-11), not an owner review,
  not an owner signature and not an owner approval.
- **Decision owner:** BrightPath owner. Recorded by the supervisor session under
  the owner's 2026-12-11 written delegation of pending product decisions to that
  session. The delegation note sits outside this repository and is not cited by
  path.
- **Source requirement:** roadmap item P6#46, "honeypots and tripwires", in the
  owner's launch roadmap. The roadmap sits outside this repository and is not
  cited by path.
- **Scope:** backend detection of probing and data misuse. Portal, Flutter,
  hosting and the edge are out of scope except where named as next steps.
- **Not a release enablement:** nothing here enables an operation, a profile row
  or a release. The one implemented part is off by default.

## Numbering note

ADR-010 is used by an unmerged native session-custody branch (see the numbering
note in ADR-011), and ADR-011 and ADR-012 exist. This ADR takes ADR-013.

## Context

What the code does today (read on `dev` at 53729fe36):

- **Unknown paths.** A path no handler matches gets Nest's not-found answer, or,
  in a release-restricted runtime, the one registered
  `404 RELEASE.OPERATION.DISABLED`
  (`backend/src/release-catalogue/adr007-unregistered-route.helper.ts`). Nothing
  records that such a path was asked for.
- **Signals.** `backend/src/audit/production-signal.service.ts` records only
  catalogued signals with closed label values
  (`production-signal-catalogue.helper.ts`), writes one structured log line and
  keeps a per-instance aggregate for the control-plane snapshot. Logs are the
  host's (Vercel today: one-day retention, no drain).
- **Alerts.** `backend/src/common/custody/ops-alert.policy.ts` builds redacted
  alerts for five closed kinds and routes them to an owner named by the release
  profile. No hosted alert receiver exists; the breach runbook leaves alert
  contacts open (`docs/ops/RUNBOOKS/PERSONAL_DATA_BREACH.md`).
- **Audit.** `audit_logs.tenant_id` is NOT NULL, so a pre-authentication event
  with no tenant cannot be written there. `platform_audit_log` has no tenant but
  accepts only the `PLATFORM_OPERATOR` principal
  (`backend/src/audit/audit-platform-chain.helper.ts`). There is no durable,
  tamper-evident home for an anonymous security event.

So a tripwire today can be detected and counted, but not durably recorded or
delivered to a person. This ADR decides where tripwires go and builds only the
part that needs no migration, no hosted secret and no account.

## Decision

Four kinds of tripwire. Each is a place no legitimate user, client or
integration ever touches, so a touch is a high-signal event.

### 1. Decoy routes (implemented here, off by default)

- A closed list of exact paths that are never mounted
  (`backend/src/security/tripwire/decoy-route.catalogue.ts`): fake operator
  consoles, fake debug and dump endpoints, secret files, and common CMS or
  database console paths. Each carries a closed class: `admin_console`,
  `debug_dump`, `secret_file`, `cms_probe`.
- An observer middleware (`decoy-route-tripwire.helper.ts`) is mounted only when
  `BRIGHTPATH_TRIPWIRES_ENABLED` is exactly `true`. It reads the method and
  path, records one `tripwire_hit_total` signal for an exact decoy, and always
  calls `next()`.
- **Same answer as any unknown path, by construction.** No decoy is a handler,
  so the request reaches the very same not-found handler as any unregistered
  path, in the ordinary and the release-restricted runtime. The decoy cannot be
  told apart from any other unknown path, and the tripwire cannot change an
  answer even when recording fails.
- **What a hit records:** the decoy class and a method class (`GET`, `HEAD`,
  `POST`, `other`). Never an address, header, query, body, path text, user or
  tenant identifier. The label set is closed, so cardinality is bounded.
- **No blocking.** A hit does not ban the source. Schools commonly share one
  carrier or campus address, so an automatic block would lock out a whole school
  for one probe. Rate limits and the edge stay the blocking layers.
- **Noise.** `cms_probe` and `secret_file` paths are hit by internet-wide
  scanners all day. Only `admin_console` and `debug_dump` hits are treated as
  targeted reconnaissance; the others are reviewed daily.
- **Collision rule.** No decoy under `/api/v1` may share its first segment with
  any mounted controller route, so a decoy never shadows a real handler and a
  new controller cannot silently turn a decoy into a route. The test scans the
  controller graph.

### 2. Canary records per school (design only)

- At provisioning, each school gets one synthetic learner and one synthetic
  guardian that belong to no class, no enrolment and no real person. Their
  contact address is a monitored mailbox that only exists for canaries.
- Detection points: (a) any backend read that returns a canary row to a user (a
  bulk export, a search, or an enumeration that walks ids); (b) any mail or SMS
  that reaches the canary mailbox or number, which means school data left the
  platform and is being used (phishing, resale, a leaked backup).
- Reports must never count canaries: every report, export and roster query
  excludes them by the same server-side predicate that marks them.
- Needs (next steps, not done here): a migration for a canary marker or a side
  table (a named column on an existing field would overload its meaning); a
  provisioning change to seed them; the exclusion predicate in every report path
  with a sweep test; a monitored mailbox and number (hosted accounts).

### 3. Canary tokens in configuration (design only)

- Plant credentials that look real but grant nothing: a canary API key in the
  hosted secret store next to real ones, one in each backup bundle, and one in
  the agent Mac's local configuration. Only a SHA-256 digest of each canary is
  known to the backend.
- Detection: the API-key and bearer intake compares the digest of a presented
  credential with the canary digests in constant time before normal
  verification, records a `CANARY_TOKEN_USED` event and then refuses exactly as
  for any invalid credential.
- Needs (next steps): the canary values and their digests are hosted secrets
  (owner custody); the intake change; an alert kind (below). A third-party
  canary-token service would also need an owner-held account.

### 4. Alert path

- Today (implemented): `tripwire_hit_total` is a catalogued production signal
  with owner `platform-operations` and runbook "Tripwire hit"
  (`docs/ops/RUNBOOKS/TRIPWIRE_HIT.md`). It reaches the structured log and the
  control-plane signal snapshot. That is a signal, not a durable record and not
  a page.
- Next steps, in order:
  1. Add `TRIPWIRE_HIT` and `CANARY_TOKEN_USED` to `OPS_ALERT_KINDS` with a
     closed field allowlist (class only) and owner routing from the release
     profile. Readiness then refuses until the profile names an owner, which is
     the intended effect.
  2. A durable home for anonymous security events. Either a platform-chain
     principal for system detections (an amendment to the platform audit chain,
     which today admits only `PLATFORM_OPERATOR`), or a tenant-free
     security-event table. Both need a reviewed migration or chain change.
  3. A log drain and an alert receiver that pages a person (hosted, owner
     accounts), with a synthetic tripwire hit as the delivery test.

## Consequences

- With the flag off (the default) behaviour is byte-for-byte unchanged.
- With it on, each decoy hit costs one map lookup and one log line. A scanner
  hammering decoys adds log volume but no new label values.
- The decoy list is in the repository. Anyone with repository access knows the
  decoys, which only costs signal, never safety. A per-deployment decoy list
  from hosted configuration is a later option.

## Proposed specification clause (NEW-CLAUSE, not yet in the spec)

`docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` is being changed by open
pull requests, so the clause text is proposed here for its owner to place:

> **Tripwires observe and never answer.** A tripwire (decoy route, canary record
> or canary token) must not change the answer the caller would get without it: a
> decoy route answers exactly as an unregistered path in every runtime, and a
> canary token is refused exactly as any invalid credential. A hit records only
> closed classes (no address, path text, header, body or identifier), never
> blocks the source, and every tripwire is off unless explicitly enabled.
> Enforced by `backend/src/security/tripwire/decoy-route-tripwire.spec.ts`.

## Verification evidence and what would prove this wrong

- `backend/src/security/tripwire/decoy-route-tripwire.spec.ts` over the real
  `configureApp()`: decoy answers equal never-existing answers (status, headers,
  envelope) in both runtimes, each hit records exactly one signal with only the
  two class labels, the flag defaults off, recorder failure never changes the
  answer, and no decoy collides with a mounted route.
- Wrong if: a decoy answer differs from an unknown path's answer in any runtime
  or entry shape (main.ts or serverless); a hit carries anything but the two
  classes; a decoy becomes a mounted route; or a legitimate client, document or
  the portal ever requests a decoy (then the signal is noise and the decoy must
  be removed).
