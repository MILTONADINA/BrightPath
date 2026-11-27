# Feature 09 rows FR-016, FR-022, FR-023, FR-024, FR-025 (2026-11-27)

Branch `feature/rows-b-comms-20261127`. Result: no row of spec 09 became
credited. FR-025 gained a real control (the allowlisted versioned sanitizer now
runs on every in-lane write path that stores a communication rich body), with a
mutation-proved test whose title keeps `NOT_PROVEN`.

Local diagnostic runs only (ts-jest is transpile-only); this is not a canonical
backend receipt.

## Requirement-id source (FR-022 to FR-025)

The feature spec already records the delegated CTO decision "FR-022..FR-025
REQUIREMENT IDS" (`features/feature-09-communication-moderation.md`, Open
Questions): an existing registered id may be cited only where its acceptance
text covers the whole row; no new id is created. Re-checked this round against
`docs/product/PRODUCT_SPEC.md` and the register:

- FR-022: candidates `BP-BLUEPRINT-0281-R01-AC-001` (owner
  BP-COMMS-PROVIDER-CHANNEL-001) and `BP-BLUEPRINT-0281-R02-AC-001` (owner
  BP-COMMS-EMERGENCY-001). Both read "Installing SMS or push does not enable it
  or make it a fallback; ordinary channel admission cannot grant emergency
  override or voice-recording authority". They name SMS and push only; in-app,
  email, WhatsApp and voice and the per-channel legal, privacy, accessibility,
  cost and outcome semantics are not covered. Two candidates, neither whole: no
  id added.
- FR-023: candidates `BP-BLUEPRINT-0301-R01-AC-001` (owner
  BP-AUDIT-ATOMICITY-001) and `BP-BLUEPRINT-0301-R02-AC-001` (owner
  BP-COMMS-PROVIDER-CHANNEL-001), identical text from BLUEPRINT.md section 10.7
  (L2363-2367). Several fit and the spec does not choose; in addition the
  restriction gate is unproven (below). No id added.
- FR-024: closest is `BP-BLUEPRINT-0479-R0x-AC-001` ("ordinary priority and role
  labels grant neither authority"), which covers priority and emergency
  authority, not every send, block, report, preference and moderation step nor
  the retirement of `communication_role_permissions`. No id added.
- FR-025: the sanitizer half belongs to `BP-COMMS-MESSAGE-LIFECYCLE-001` (FR-006)
  and the attachment half to `BP-FILE-ATTACH-001`. No single id covers the row.
  No id added.

## FR-025: what was built

The measurement note ("no allowlisted rich-content sanitiser") was stale: the
repository already shipped `backend/src/common/rich-content-allowlist.helper.ts`
(version 2, closed tag allowlist, every attribute removed, unknown markup
stripped, active schemes removed). The real gap was that it was not applied on
most write paths. No new dependency was added.

- `sanitizeStoredRichContent` (same rules and version, in-app allowlist, no
  truncation: the request DTO bounds the input, so a 10 001 to 20 000 character
  body is stored whole and sanitized instead of being silently cut).
- Applied on: announcement create and update
  (`announcement-organization-scope.helper.ts`), versioned announcement publish
  and correction, both the projection and the version row, with the digest taken
  over the sanitized body (`announcement-versions-write.helper.ts`),
  communications-compose draft (`communications-compose.service.ts`),
  communication template create and default setup
  (`communication-templates.service.ts`), locale template
  (`communication-locale-template.helper.ts`), notification template
  (`notifications/notification-template-write.helper.ts`), legacy `messages`
  create (`messages.service.ts`) and edit (`legacy-message-patch.helper.ts`,
  used by `communication.service.ts`).
- Test: `backend/src/communication/fr-025-stored-rich-content.spec.ts`, title
  `NOT_PROVEN: BP-COMMS-MESSAGE-LIFECYCLE-001 FR-025 (the row carries no
  requirement id: ...): stored communication rich content passes the allowlisted
  versioned sanitizer on every in-lane write path`. Six cases drive the real
  helpers and services with a recording Prisma double and a stored-XSS corpus
  (script, img onerror, javascript: link, svg onload, iframe, attribute on an
  allowed tag).
- Mutation 1: `sanitizeStoredRichContent` returning its input: 6 of 6 tests
  fail. Mutation 2: compose draft storing `dto.body` raw: 1 failed, 5 passed.
  Restored: 6 passed.

Remains NOT_PROVEN: no requirement id; the HOD announcement create path
`backend/src/hod/hod-announcement-write.helper.ts` (outside this job's lanes)
still stores raw content; finance and misc templates are outside the lanes and
not checked; the attachment half (caller-supplied signed storage path as
identity, legacy stored URL on read, staging object signed) is unchanged. The
stored rows (announcements, communications, templates) do not record the
sanitizer version per row; that needs a migration and was not done.

## FR-016

Has its ids. Every title stays `NOT_PROVEN` because
`BP-BLUEPRINT-0296-R02-AC-001` requires a successful appeal to restore the most
recent named version, and no read path projects a restored version:
`recheckVersion` (`moderation/comm-moderation-remedy-check.helper.ts`) refuses
every `message_version` remedy by design. The missing decision is the
restored-version projection: what readers see after an upheld appeal names a
retained (sanitized, pre-edit) version while the live row holds later content.
Neither the spec nor BLUEPRINT.md 10.5 (L2326-2338) defines it. Not changed.

## FR-022

No requirement id (above). Providers are sandbox or absent; existing tests prove
deny by default per channel. Not changed.

## FR-023

No requirement id (two candidates). Undecided part, restated: the restriction
gate is reached only when an outbox row carries a `message_id`, and no production
enqueue path puts a conversation message through the outbox (the only enqueue is
a non-conversation SMS batch; `POST /communication/dispatches {message_ref}` is
not built). Proving it needs a decision on whether the conversation dispatch
operation is in scope. Not changed.

## FR-024

No requirement id. `communication_role_permissions` is still read by
`comm-send-permission.guard.ts`, `messages/conversation-send-policy.service.ts`
and `communication-paid-dispatch-governance.helper.ts`, only as a narrowing limit
after a capability grant (`fr-024-capability-gate.spec.ts`). Not changed.
