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


# Part 2 (2026-11-27): sanitizer everywhere, attachment lifecycle, row ids

Same branch, continuing from `5f0f66fcbc`. Local diagnostic runs only
(transpile-only ts-jest); not a canonical backend receipt.

## 1. Stored rich content: write-path inventory (FR-025 sentence 1)

Started from the Prisma models that hold a rendered body (announcements,
messages, templates, drafts, notices, compositions, snapshots, newsletters,
LMS posts, remarks) and traced every `create`/`update`/`upsert`/`createMany`/
`updateMany` that writes the body column. Rendering facts used below:
`apps/portal/src` has no `dangerouslySetInnerHTML` and no `innerHTML`
assignment of stored data (the only `innerHTML` is the `''` clear in
`lib/env/error-ui.ts`), so the portal renders every stored string as a React
text node; `apps/flutter/pubspec.yaml` has no HTML or markdown renderer; server
email templates escape with `common/escape-html.ts`.

Sanitized by the one shared entry point (`common/rich-content-allowlist.helper.ts`,
version `RICH_CONTENT_SANITIZER_VERSION` = 2; `sanitizeMessageForHistory` is the
same rules and version for direct-message history):

| Table.column | Write path | Status |
|---|---|---|
| announcements.content (HOD department create) | `hod/hod-announcement-write.helper.ts:129` | sanitized (Part 2; was raw) |
| announcements.content (create, update) | `communication/announcement-organization-scope.helper.ts:116`, `:144` | sanitized (Part 1) |
| announcements.content + announcement_versions.content | `communication/announcement-versions/announcement-versions-write.helper.ts:76`, `:203` | sanitized (Part 1) |
| communications.body (compose draft) | `communication/communications-compose.service.ts:79` | sanitized (Part 1) |
| communication_templates.body_template | `communication/communication-templates.service.ts:48`, `:99` | sanitized (Part 1) |
| communication_locale_templates.body_text | `communication/communication-locale-template.helper.ts:51` | sanitized (Part 1) |
| messages.body (legacy create, edit) | `communication/messages.service.ts:47`, `communication/legacy-message-patch.helper.ts:14` | sanitized (Part 1) |
| messages.body (parent to school message) | `communication/communication-parent-message-claim.helper.ts:46` | sanitized (Part 2; was raw; the replay key and lock use the sanitized body) |
| broadcast_logs.content + fanned-out notifications (broadcast dispatch) | `communication/communication-broadcast-dispatch.service.ts:72` | sanitized (Part 2; was raw) |
| message_templates.body (notification templates) | `notifications/notification-template-write.helper.ts:36` | sanitized (Part 1) |
| message_templates.body (finance templates create, update) | `finance/finance-message-templates.service.ts:96`, `:112` | sanitized (Part 2; was raw, same table as the notification templates) |
| notifications.body (every notification row) | `notifications/notification-delivery.service.ts:99` | sanitized (Part 2; was raw; admin-sent and route-originated notification text) |
| sms_templates.content (create, update) | `misc/misc-sms-templates.service.ts:77`, `:99` | sanitized (Part 2; was raw) |
| communication_compositions.body (institution compose) | `organization/organization-communication-compositions.helper.ts:62` (dev split the service; re-applied at the new place after the merge) | sanitized (Part 2; was raw; the content digest is taken over the sanitized body) |
| message_audience_snapshots.body (record-boundaries direct and class messages) | `record-boundaries/messages/message-audience-snapshot.helper.ts:98` | sanitized (Part 2; was raw) |
| conversation_messages.content (send, both edits) | `messages/messages-send.service.ts:82`, `messages/message-versions/message-edit.helper.ts:123`, `messages/conversations-crud.service.ts:174` | sanitized |
| conversation_message_versions.content_sanitized | `messages/conversation-message-history.helper.ts:51` | sanitized, row records `sanitizer_version` |
| message_versions.content | `messages/message-versions/message-edit.helper.ts:123` (EDIT), `message-version-snapshot.helper.ts` (ORIGINAL copies the stored, already sanitized content), retract stores `null` | sanitized at source |
| comm_evidence_snapshots.content | `communication/evidence-hold.service.ts:123` copies `conversation_messages.content` | sanitized at source (byte-exact evidence copy) |
| comm_outbox.body, SMS send | `communication/outbox/comm-outbox.service.ts:55`, `communication/sms/sms.service.ts:60` | sanitized (SMS surface: no markup) |
| email relay html | `communication/communications-email-relay.helper.ts:65` | sanitized (email surface) |

Plain text, rendered as text (not routed through the rich-content sanitizer):

| Table.column | Write path | Where it is escaped |
|---|---|---|
| broadcast_logs.content (email and SMS send logs) | `queues/processors/email.processor.ts:107`, `communication/email/email-sender.service.ts:143`, `communication/sms/sms-sender-records.helper.ts:53` | logs of an already built payload (escaped email template, email-surface or SMS-surface sanitizer output, or a constant); portal text node |
| notifications.body (system strings) | `finance/mobile-money-receipt.helper.ts:134`, `principal/principal-hod-assignment.helper.ts:282` | server-built text; portal text node |
| lms_topic_versions.body, lms_reply_versions.body, lms_discussion_corrections.body | `lms/lms-forum-topic-create.helper.ts:90`, `lms/lms-forum-reply-create.helper.ts:116`, `lms/lms-discussion-correct.service.ts:87` | structured document, strictly validated and rendered by `lms/lms-rich-text.helper.ts` with `escapeHtml` (feature 68 O-68-3 pipeline; an unknown node or mark is refused). This is a separate, pre-existing pipeline for a different feature and was not changed |
| alumni_newsletter_items.body, alumni_success_stories.body, alumni_free_text.body | `alumni/alumni-newsletter.helper.ts:69`, `alumni/alumni-success-stories.service.ts:37`, `alumni/alumni-profile-fields.helper.ts:93` | alumni free text; disclosed through `escapeFreeText` (`alumni/alumni-disclosure.helper.ts:178`); no backend read renders newsletter items; portal text node |
| shared_resources.content (Json), report_templates.template_content, assignment_reminders.message_template, institution_thank_you_messages.body_fields (Json), grades.remarks, assignment_submissions.submission_text | `library/library-resources.service.ts:79`, `analytics/report-templates.service.ts:111`, `assignments/assignment-reminders-create.helper.ts:49`, `institution-model/institution-model-messaging.service.ts:59`, grades and assignment helpers | structured JSON or plain text outside communication; portal text node |

NOT sanitized rich-content paths remaining: none found.

Pre-existing, not changed: `common/security-content/rich-text-sanitizer.helper.ts`
(`sanitizeRichText`) is a second sanitizer re-exported by
`common/graph-security-content-headers-policy-helper.ts`; no write path above
calls it. Retiring it is outside this row.

### Is the stored row required to record the sanitizer version?

The row says "Rich content MUST pass an allowlisted versioned sanitizer". Its
BLUEPRINT clause (BLUEPRINT.md L2253-2255, section 10.1) reads "Rich content
uses an allowlisted versioned parser/sanitizer and accessible rendering", and the
security restatement (L3380) reads "Rich text uses an allowlisted, versioned
parser/sanitizer plus safe rendering". Both require the sanitizer itself to be
versioned; neither requires each stored row to record the version. The
"safe content version" a conversation/message binds (L2244-2246) belongs to the
10.1 binding sentence, not to this row, and retained direct-message history
already records `sanitizer_version`. So no column and no migration were added;
the version is `RICH_CONTENT_SANITIZER_VERSION`, and bumping it is required by
the helper's header whenever the allowlist or rules change.

## 2. Attachments (FR-025 sentence 2)

Paths that accept an attachment reference:

- Conversation messages (`POST /messages`, `POST /conversations/:id/messages`).
  Before: `attachmentUrl`, a signed Supabase URL whose path was looked up as the
  identity; the stored JSON kept the storage `path`; the read returned a legacy
  stored `url` when there was no file id and signed the staging `path`. After:
  `durableMessageAttachments` (`messages/messages-attachment.helper.ts:45`)
  refuses any `attachmentUrl` with `VALIDATION.FIELD_INVALID` before any lookup;
  only `attachmentFileId` is accepted, and only as a USABLE `chat_attachment` the
  sender uploaded in the same tenant and the sender's school (a NULL school is
  never a wildcard); the stored JSON is `{clientMessageId, fileId}`; the object
  is linked to that one message inside the message transaction by a
  compare-and-set that requires it to be unlinked
  (`messages/messages-send.service.ts:116`), so a duplicate link refuses and rolls
  the message back; the read (`messages/messages-attachment.helper.ts:117`) signs
  only the promoted immutable version (`resolvePromotedReadTarget`, feature 15
  FR-007) of a USABLE object linked to that message, and returns no capability
  for a legacy URL, an unlinked or foreign object, a staging-only object or a
  digest mismatch. DTOs: `attachmentFileId` / `attachment_file_id` added;
  `attachmentUrl` / `attachment_url` kept in the schema as deprecated and refused.
- Record-boundaries direct and class messages (`attachment_file_ids`). Before:
  file ids, tenant-scoped, no school predicate, no link. After: the shared
  `assertAcceptedAttachments` (`record-boundaries/messages/message-attachment-accept.helper.ts`)
  requires the class or direct-message school, and `insertSnapshot` links each
  object to the snapshot in its transaction (`message-audience-snapshot.helper.ts:110`).
- No other communication, notification or HOD path accepts an attachment
  reference (report-card email attachments are generated server-side).

Client follow-up (outside this job's lanes): the Flutter messaging client
(`apps/flutter/lib/core/services/file_upload_reconciler.dart:72`,
`features/messaging/data/message_offline_queue.dart`) still sends
`attachmentUrl` and must send the file id; the generated TypeScript and Dart
projections need regeneration from the new `backend/openapi.json`. Messaging is
disabled in the first release profile (O-09-1), so no enabled journey regresses.

## 3. Tests and mutations

`backend/src/communication/fr-025-whole-row.spec.ts`, describe title
`BP-COMMS-MESSAGE-LIFECYCLE-001 BP-FILE-ATTACH-001 feature-09 FR-025: stored rich
content passes the one allowlisted versioned sanitizer on every write path, and
attachments use the feature 15 file lifecycle, never a public or provider URL`
Each Part 2 path runs the battery (script element, event-handler
attribute, `javascript:` URL, SVG payload, nested markup, malformed markup, an
allowed element with a forbidden attribute) and a legitimate formatted message
that must survive byte for byte; one case pins that stored content and message
history share one rule set and version. Attachment cases cover URL refusal, tenant,
school and USABLE acceptance, the NULL school, the in-transaction link, the
duplicate link, the snapshot link and the promoted-only read.

Mutations (each applied alone, the spec run, the source restored):

Run with the earlier 97-test version of the spec (it then also held a
source-text inventory case, since removed because the cross-surface source-proof
ratchet counts it as debt; the inventory lives in this document instead).

| Mutation | Result |
|---|---|
| HOD announcement stores `input.content` raw | 8 failed, 89 passed, 97 total |
| parent message stores `submitted.body` raw | 8 failed, 89 passed, 97 total |
| finance template create stores `dto.body` raw | 7 failed, 90 passed, 97 total |
| finance template update stores `dto.body` raw | 7 failed, 90 passed, 97 total |
| SMS template create stores `dto.content` raw | 7 failed, 90 passed, 97 total |
| SMS template update stores `dto.content` raw | 7 failed, 90 passed, 97 total |
| institution composition stores `dto.body` raw | 8 failed, 89 passed, 97 total |
| record-boundaries snapshot stores `input.body` raw | 8 failed, 89 passed, 97 total |
| broadcast dispatch uses `data.message` raw | 8 failed, 89 passed, 97 total |
| notification row stores `notification.message` raw | 8 failed, 89 passed, 97 total |
| `attachmentUrl` refusal removed | 5 failed, 92 passed, 97 total |
| school predicate removed from acceptance and link | 2 failed, 95 passed, 97 total |
| link compare-and-set result ignored | 2 failed, 95 passed, 97 total |
| read signs a staging path instead of the promoted target | 4 failed, 93 passed, 97 total |

Each source file was restored after its run; the restored spec passes (see
Checks).

Existing specs updated to the new attachment contract (no assertion removed):
`communication/verification/fr-019-rich-content-file.spec.ts`,
`messages/messages-send.service.spec.ts`, `messages/messages-edge-contracts.spec.ts`,
`messages/messages-attachment-renewal.spec.ts`,
`messages/messages-sanitized-send.spec.ts`,
`messages/FR-027.BP-MESSAGE-DIRECT-001.spec.ts`,
`record-boundaries/messages/message-attachment-accept.lifecycle.spec.ts` (plus a
cross-school case). The single-id titles of `fr-025-stored-rich-content.spec.ts`
and `messages-sanitized-send.spec.ts` lost their stale `NOT_PROVEN` reasons and
name one id each, so they do not credit the row.

## 4. Row ids (CTO decision: summary rows carry all their ids)

### FR-025 — ids added: `BP-COMMS-MESSAGE-LIFECYCLE-001`, `BP-FILE-ATTACH-001`

| Sentence | Id |
|---|---|
| "Rich content MUST pass an allowlisted versioned sanitizer" | `BP-COMMS-MESSAGE-LIFECYCLE-001` (AC: "Edit, retract and moderate a message containing hostile rich content: versioned sanitized content ... survive") |
| "attachments MUST use the file lifecycle of Feature 15, never a public or provider URL" | `BP-FILE-ATTACH-001` (feature 15 FR-006, the file-lifecycle attach requirement; feature 09 cites Feature 15 for the file lifecycle and names no narrower id) |

Note: feature 09 names the file lifecycle by linking Feature 15, not by an id;
`BP-FILE-ATTACH-001` is the id of that lifecycle's attach requirement. Whole-row
proof: the describe above. Not covered by this row's proof: the full
`BP-FILE-ATTACH-AC-001` battery for every other feature that attaches files.

### FR-023 — ids added: `BP-BLUEPRINT-0301-R02-AC-001`, `BP-BLUEPRINT-0478-R04-AC-001`

| Sentence | Id |
|---|---|
| "Message and audience acceptance, with its audit and outbox rows, MUST commit durably before dispatch" | `BP-BLUEPRINT-0478-R04-AC-001` ("Crash after message acceptance before provider dispatch; durable audience and recipient records survive") and `BP-BLUEPRINT-0301-R02-AC-001` ("durable acceptance/outbox survives") |
| "dispatch workers claim with lease and compare-and-set" | `BP-BLUEPRINT-0301-R02-AC-001` ("lease/CAS prevents duplicate claim") |
| "use operation-specific retry and reconciliation" | `BP-BLUEPRINT-0301-R02-AC-001` ("Kill a Vercel worker before and after provider effect") |
| "recheck every mutable gate (...) before the effect" | `BP-BLUEPRINT-0301-R02-AC-001` ("mutable authority is rechecked before any retry effect") |

Both restated, so both ids are on the line. Scope of the conversation dispatch:
the feature 09 API table lists it (`features/feature-09-communication-moderation.md:215`,
"`POST` | `/communication/dispatches` | `DispatchDto {message_ref, audience_ref,
channels[], intent_id}`"), so it is in the row's operation set; the release
profile (`docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:157`) lists
`BP-MESSAGE-DIRECT-001`, `BP-MESSAGE-GROUP-001`, `BP-MESSAGE-CLASS-001`,
`BP-ANNOUNCEMENT-001` as "Disabled", so it is not in the release. The spec
settles scope; the operation is not built, and building it needs a new
operation-catalogue admission, which this job may not touch. FR-023 stays
`NOT_PROVEN`; the title in
`backend/src/communication/outbox/fr-023-gate-recheck.spec.ts` now names both
ids and that reason.

### FR-022 — no ids (unchanged)

| Sentence | Id |
|---|---|
| "In-app, push, SMS, email, WhatsApp and voice MUST be independent capabilities with their own provider, legal, privacy, accessibility, cost and outcome semantics" | none: `BP-BLUEPRINT-0281-R01-AC-001` names only SMS and push enablement, `BP-BLUEPRINT-0289-R01-AC-001` only SMS dispatch and email admission; in-app, WhatsApp and voice and the per-channel legal, privacy, accessibility, cost and outcome semantics have no registered requirement |
| "installing an SDK or naming a provider MUST NOT enable a channel or make it a fallback" | partly `BP-BLUEPRINT-0281-R01-AC-001` (SMS and push only) |

### FR-024 — no ids (unchanged)

| Sentence | Id |
|---|---|
| "Every send, block, report, moderation step, preference change and emergency action MUST be authorized by an explicit capability plus current relationship, resource and purpose (never a role label)" | partly `BP-BLUEPRINT-0479-R01/R02/R03-AC-001` (priority and role labels grant no emergency or moderation authority); send, block, report and preference authorization by relationship, resource and purpose have no registered requirement |
| "the legacy `communication_role_permissions` role matrix MUST NOT be the authority" | none |

### Enrich (dry run, no `--apply`)

`python3 "$HOME/Library/Application Support/BrightPath/tools/workers/census-req-enrich.py" "$HOME/Library/Application Support/BrightPath/roadmap/p0" features`
would add, for spec 09:

```
09 FR-022 | NONE
09 FR-023 | BP-BLUEPRINT-0301-R02-AC-001,BP-BLUEPRINT-0478-R04-AC-001
09 FR-024 | NONE
09 FR-025 | BP-COMMS-MESSAGE-LIFECYCLE-001,BP-FILE-ATTACH-001
```

(`found 2 none 6` over the whole census, rerun after the dev merge.) Both new rows would be `req_all`.
Not applied. `row-gaps-v2.py 09` reads the census, so it still reports FR-022 to
FR-025 as "NO REQUIREMENT ID" until the enrich is applied by the orchestrator.
The only title naming FR-025 with both ids is the whole-row describe above; the
only title naming FR-023 with both ids is the `NOT_PROVEN` case in
`fr-023-gate-recheck.spec.ts`, so applying the enrich should credit FR-025 only through the
new title, by the counter rule (label plus every id, no `NOT_PROVEN`), and
not FR-023. The counter was not run against an enriched census here.

## 5. FR-016: Owner decision needed

`BP-BLUEPRINT-0296-R02-AC-001` (owner `BP-COMMS-REPORT-001`) says "successful
appeal restores the appropriate version without deleting held evidence".
Neither FR-016 nor BLUEPRINT.md 10.5 (L2326-2338) defines what a restoration
projects; `recheckVersion`
(`backend/src/communication/moderation/comm-moderation-remedy-check.helper.ts`)
therefore refuses every `message_version` remedy. FR-016 stays `NOT_PROVEN`. The
owner must decide:

1. What readers see after an upheld appeal that names a retained version: the
   named version's sanitized content in place of the live content, the live
   content with a "restored" marker, or the named version only for the parties
   to the appeal.
2. Which version is authoritative afterwards: does the restoration append a new
   version (a `RESTORATION` kind whose content copies the named version, so a
   later edit or retraction builds on it), or does it re-point the live row to
   the named version; and what happens when the sender edited or retracted the
   message after the moderation decision.
3. What the audit shows: one audit fact for the restoration naming the appeal,
   the deciding reviewer, the named version number and digest and the version it
   superseded; and whether participants are notified.

## 6. Checks

All run in this clone on the Part 2 working tree (diagnostic, not canonical).

| Check | Result |
|---|---|
| `npx jest src/communication src/messages src/hod src/notifications src/common/validation --maxWorkers=3` | `Tests: 3571 passed, 3571 total` (282 suites) |
| `npx jest src/record-boundaries src/organization src/misc src/finance/finance-message-templates --maxWorkers=3` | `Tests: 1678 passed, 1678 total` (199 suites) |
| `npx jest src/finance/ --maxWorkers=3` | `Tests: 4641 passed, 4641 total` (344 suites) |
| final targeted run after the last spec edit (whole-row, stored-rich-content, fr-023, verification, messages, record-boundaries/messages, notifications) | `Tests: 1022 passed, 1022 total` |
| `npx jest src/communication/fr-025-whole-row.spec.ts` | `Tests: 97 passed, 97 total` |
| `NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit` | exit 0, no output |
| `npm run swagger:export` | build PASS; the export step needs the placeholder environment `check-openapi-freshness.mjs` uses, so `node dist/main` was run with that same placeholder set (no secret read); `backend/openapi.json` changed only in the two message DTOs |
| `node scripts/check-openapi-freshness.mjs` | `PASS: backend/openapi.json exactly matches a fresh deterministic export` |
| `node scripts/operation-catalogue.test.mjs` | 23 pass, 0 fail |
| `node scripts/check-openapi-breaking.mjs` | `PASS: openapi backward compatible (1407 released paths, 1740 operations, 859 reviewed exception(s))` |
| `python3 features/check_specs.py . BPA-COMMUNICATION-MODERATION` | 0 problems; the whole-repo run reports 19 problems, identical on a `git archive HEAD` copy (other features' anchors) |
| `python3 features/test_check_specs.py` | `Ran 8 tests`, `OK` |
| `python3 scripts/masterpiece/blueprint_reconciliation.py --root . --structure` | `PASS: blueprint reconciliation mode=structure status=COMPLETE ... unclassified=0`, exit 0 |
| `node scripts/check-behavioural-proofs.mjs` | `PASS` |
| `node scripts/check-cross-surface-source-proofs.mjs` | FAIL on three Flutter files only (`us_42_8_replay_off_by_default_test.dart: 1 > 0`, `android_native_configuration_test.dart: 6 > 5`, `ios_native_configuration_test.dart: 8 > 6`); the same three lines fail on a `git archive HEAD` copy, so they predate this change. A first version of the whole-row spec added a source-reading inventory case that this gate flagged (`fr-025-whole-row.spec.ts: 1 > 0`); it was removed. |
| `node scripts/check-spec-traceability.mjs` | FAIL, output identical to the `git archive HEAD` copy (pre-existing: workflow-run tests cited by no clause) |
| `bash scripts/semgrep-invariants-ratchet.sh` | not reached before the interruption; see section 7 |
| semgrep with the invariant config on the 27 changed backend files | 0 findings, 0 errors |
| `npx eslint --max-warnings=0` on the changed backend files | only `organization-communication-compositions.service.ts`: 51 prettier errors, the same 51 as the HEAD version of that file (the file is not prettier-formatted at HEAD and would exceed the 200-line service cap if formatted). The unused `SmsDispatchContext` import in `notification-delivery.service.ts`, also present at HEAD, was removed. |
| `npx prettier --check` on the changed backend files | only the same compositions service file (pre-existing) |

## 7. Continuation after the interruption (2026-11-27, second worker)

The first Part 2 worker was cut off with all of sections 1 to 6 done in the
working tree but uncommitted, and the semgrep ratchet row unfilled. The second
worker read every uncommitted diff against `HEAD`: no deliberate mutation was
left in place (each guarded line matched the sanitized or refusing form), so the
tree was committed as is (`4be9ddc4fb`) after the targeted suites passed on it.
Then `origin/dev` was merged (merge commit `484b480e19`). Dev had split
`organization/organization-communication-compositions.service.ts`; the compose
body moved to `organization/organization-communication-compositions.helper.ts`,
so the dev service was taken whole and the sanitizer re-applied at
`organization-communication-compositions.helper.ts:62`. After the merge, the
other `body`/`content` writers dev added or moved were re-checked:
`communication/communication-extended-messages.service.ts` passes the body to
`claimParentSchoolMessage` (sanitized), `communication/communication-announcement-input.helper.ts`
feeds `announcementsService.create` (sanitized in
`announcement-organization-scope.helper.ts`), and
`communication/communication-preview-check.service.ts` stores no body (digest
and counts only).

Re-run in this session, after the merge unless marked:

| Check | Result |
|---|---|
| `npx jest src/communication src/messages src/hod src/notifications src/common/validation --maxWorkers=3` (before and after the merge) | `Tests: 3571 passed, 3571 total` both times |
| `npx jest src/record-boundaries src/organization src/misc src/finance/finance-message-templates --maxWorkers=3` (before and after the merge) | `Tests: 1678 passed, 1678 total` both times |
| mutation: HOD announcement stores `input.content` raw (before the merge) | `Tests: 7 failed, 90 passed, 97 total` (the first worker recorded 8 with an earlier spec version) |
| mutation: `attachmentUrl` refusal disabled (before the merge) | `Tests: 5 failed, 92 passed, 97 total`; restored `Tests: 97 passed, 97 total` |
| mutation: composition body raw at its post-merge place | `Tests: 7 failed, 90 passed, 97 total` |
| `NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit` | exit 0 |
| `node scripts/check-openapi-freshness.mjs` | `PASS: backend/openapi.json exactly matches a fresh deterministic export` |
| `node scripts/operation-catalogue.test.mjs` | `pass 23`, `fail 0` |
| `node scripts/check-openapi-breaking.mjs` | `PASS: openapi backward compatible (1407 released paths, 1740 operations, 859 reviewed exception(s))` |
| `python3 features/check_specs.py . BPA-COMMUNICATION-MODERATION` | `"problems": 0` |
| `python3 features/test_check_specs.py` | `Ran 8 tests`, `OK` |
| `python3 scripts/masterpiece/blueprint_reconciliation.py --root . --structure` (waited to exit) | `PASS: blueprint reconciliation mode=structure status=COMPLETE manifest_id=b5a9569d5468936e5b760a16b97dfbf6e264f823f35bf959cd3cc99ff2752a4c segments=27 spans=1313 candidates=767 unclassified=0` |
| `node scripts/check-behavioural-proofs.mjs` | `PASS` |
| `node scripts/check-cross-surface-source-proofs.mjs` | `PASS` (the Flutter debt the first worker saw is resolved on dev) |
| `node scripts/check-spec-traceability.mjs` | `PASS` |
| `bash scripts/semgrep-invariants-ratchet.sh` | FAIL, twice, only on rule timeouts under host load (load average 33 to 61): first `Semgrep scan errors: 110 (baseline 0)`, then `Semgrep scan errors: 8 (baseline 0)`; no timed-out file is a file this branch changes; no finding was reported. Not a pass; needs a rerun on an unloaded host |
| `semgrep scan --config .claude/semgrep/brightpath-invariants.yml` on the 37 changed backend `.ts` files | `Ran 17 rules on 37 files: 0 findings.` |
| `npx eslint --max-warnings=0` on the 37 changed backend `.ts` files | 2 `no-control-regex` errors in `common/rich-content-allowlist.helper.ts` (lines 68, 159); the `origin/dev` version of the file has the same 2 errors (pre-existing regexes, unchanged here; not suppressed) |
| `npx prettier --check` on the 37 changed backend `.ts` files | `All matched files use Prettier code style!` |
| `npx prettier --check` on the evidence and feature-09 markdown | not run: the root Prettier config fails to load (`Cannot find package 'prettier-plugin-tailwindcss'`) |
| census enrich, dry run | `09 FR-023 \| BP-BLUEPRINT-0301-R02-AC-001,BP-BLUEPRINT-0478-R04-AC-001`, `09 FR-025 \| BP-COMMS-MESSAGE-LIFECYCLE-001,BP-FILE-ATTACH-001`, FR-022 and FR-024 `NONE` |
| `row-gaps-v2.py 09` | still `NO REQUIREMENT ID` for FR-022 to FR-025 (the census is not enriched; `rows not credited: 5`) |

Still open: the semgrep ratchet needs a clean run; FR-016 owner decision
(section 5); FR-023 stays `NOT_PROVEN` until `POST /communication/dispatches` is
built and admitted; FR-022 and FR-024 have sentences with no registered id; the
Flutter client and generated TS/Dart projections must move to
`attachmentFileId`; the census enrich is for the orchestrator to apply.

## 8. Independent verification (2026-11-27, verifier)

Commits reviewed: `5f0f66fcbc`, `4be9ddc4fb`, `484b480e19` (merge of dev),
`b9fd71c5d1`. Local diagnostic runs only (transpile-only ts-jest); not a
canonical backend receipt.

Write-path inventory, independent: every Prisma model in
`backend/prisma/schema.prisma` with a `body`/`content`/`body_template`/
`body_text`/`message_template`/`template_content` column was listed (32
models) and every non-spec `create`/`createMany`/`update`/`updateMany`/`upsert`
on the communication ones was traced. Every user-supplied rich body is
sanitized before the write with `sanitizeStoredRichContent` /
`sanitizeRichContent` / `sanitizeMessageForHistory` (same rules, version 2), and
the stored value is the sanitized one. The other writers store status only
(`comm-outbox-transition.helper.ts`, `communication-paid-dispatch-governance.helper.ts:149`,
`notification-records.service.ts`, `notifications-system.service.ts`), copy an
already sanitized value (`message-version-snapshot.helper.ts`,
`evidence-hold.service.ts`, `communication-broadcast-claim.helper.ts:125` gets
the sanitized `message` from the dispatch service), or store server-built
text. No raw SQL `INSERT` into a communication content table exists. Models
outside communication with a body column (`clinic_visit_*`, `statement_receipts`,
`tertiary_policy_versions`, `performance_assessment_responses`) are clinical,
server-generated or Json and are not rendered as HTML; `apps/portal/src` has no
`dangerouslySetInnerHTML`. Not sanitized and not rich: `subject`/`title`
columns (plain text). No unsanitized rich-content path found.

Sanitizer probe: `backend/src/common/rich-content-allowlist.verifier-probe.spec.ts`
(added) drives 30 hostile payloads (event handlers, mixed-case/whitespace/
control-character/entity `javascript:` and `data:` URLs, `<svg>`, `<math>`,
`<style>`, `style=`, nested and unclosed tags, comments, CDATA, `srcdoc`,
`<a target>`) through in-app, email, stored and SMS, plus idempotence and long
input. None survived; no sanitizer change was needed.

The two `no-control-regex` errors (HEAD lines 68 and 159) are present on
`origin/dev` (lines 68 and 142 there). Both expressions are deliberate and
correct: line 68 strips C0 except tab, LF and CR (the comment omits CR), DEL
and C1; line 159 restores the `\u0001n\u0002` placeholders, which input cannot
forge because control characters are stripped first.

Row-proof gap found and fixed: removing the sanitizer from a Part 1 path
(`communications-compose.service.ts`) left the FR-025 whole-row describe
green (`Tests: 97 passed, 97 total`); only the single-id Part 1 spec failed. The
whole-row describe now also drives the ten Part 1 paths (organization
announcement create and update, versioned publish, compose draft,
communication/locale/notification templates, legacy message create and edit,
conversation message send): 177 tests; the same mutation now gives
`Tests: 7 failed, 170 passed, 177 total`, as does a raw legacy message edit.

Attachment follow-up outside this row (pre-existing, feature 15): the generic
`FilesService.getFile` lets any staff caller in the tenant read a file by id
with no school predicate; record-boundaries snapshot attachments are read only
through it.

