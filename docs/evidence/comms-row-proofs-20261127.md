# Feature 09 row proofs: FR-022, FR-023, FR-025 (2026-11-27)

All three rows remain NOT_PROVEN after independent verification; see the FR-023
section. Round 2 (below) proved the reconciliation obligation of FR-023; the
restriction obligation stays unproven, so FR-023 stays NOT_PROVEN.

Branch `feature/comms-row-proofs-20261127`. Decision: delegated CTO decision of
2026-11-27 (owner delegation 2026-11-25), reported to the owner. It allows
existing registered requirement ids to be cited only where their acceptance text
covers the whole row. No new id was created. `docs/product/PRODUCT_SPEC.md` and
`docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` were not edited.

Local diagnostic runs only: ts-jest unit runs (transpile-only), eslint on changed
files and `features/check_specs.py`. This is not a canonical backend receipt.

## Provenance of "no ids on FR-022..025"

`git log -S"FR-022" -- features/feature-09-*.md` returns one commit,
`14dd16da4c 2026-10-09 Milton Adina docs(features): OC SpecKit feature specs for
all 97 graph features, anchors and README` (co-authored by Claude Opus 5.5). That
commit created the four cross-cutting rows without ids. Its message has no
instruction about withholding ids. I found no such instruction in the spec, in
`features/README.md` or in `docs/product/owner-decisions/` (grep for `FR-02[2-5]`
and for "no requirement id" phrasing). The empty ids come from authoring, not
from an owner decision record, so the delegated decision does not supersede an
owner record.

## Digest pin check

`grep -rn "feature-09" docs/product/release-profiles/k14-tools scripts/masterpiece docs/architecture/BLUEPRINT_RECONCILIATION.json docs/product/*.json`
exits 1 with no output. Nothing pins the bytes of the feature-09 file.

## FR-023: NOT_PROVEN (verifier correction, no ids on the row)

Independent verification (2026-11-27) found two row obligations the credited test
does not cover, so the title now carries `NOT_PROVEN` and the FR-023 line carries
no id:

- Reconciliation: the row says workers "use operation-specific retry and
  reconciliation". The test only shows an indeterminate row is never resent. The
  product reconciliation path (an authenticated provider status resolving an
  indeterminate row, `provider-callback/comm-provider-status-rules.helper.ts`) is
  never exercised.
- Restriction gate: the test reaches it only by setting `message_id` on the fake
  outbox row by hand. `comm-outbox-enqueue.helper.ts` never writes that column,
  so no row reaching the worker through real enqueue can carry a message and the
  gate cannot fire in production today.

### Round 2 (2026-11-27): reconciliation proven, restriction still open

Reconciliation, now exercised in the same test (step 3), through the real
`CommOutboxService`, `CommOutboxWorkerService`, `recheckOutboxRow`,
`reclaimExpiredLeases`, `CommProviderCallbackService`, `applyVerifiedProviderStatus`,
`decideProviderStatus` and `SandboxHmacStatusVerifier`. Doubles: the in-memory
database, the SMS adapter and the HMAC test secret (the provider boundary).

What the spec requires of the path. Edge cases: "Response lost after provider
acceptance, malformed proxy response, process death after possible effect: same
indeterminate operation; no blind resend; authenticated status resolves it."
Failure modes: "Authenticated status resolves the same account, recipient and
template operation; no blind resend." The gate recheck is owed "before the effect"
(FR-023) and "before any retry effect" (`BP-BLUEPRINT-0301-R02-AC-001`).
Reconciliation makes no provider call (`CommProviderCallbackService`: "this service
never sends, so it can never resend"). So no gate is rechecked when an
indeterminate row is reconciled, because no effect follows. A gate that refuses
by then cannot recall bytes that may already have gone. It also cannot cause a
resend, because the resolved row is final (accepted or failed) and is never
claimed again. Nobody receives anything they would not have received before.

The test asserts:
- A provider timeout leaves both rows `indeterminate` (`PROVIDER_OUTCOME_UNKNOWN`)
  with the provider and account recorded. A second drain does not resend.
- Gates turn refusing after the possible effect: A's relationship is revoked and
  B blocks the sender. A wrongly signed status throws
  `COMM_PROVIDER_CALLBACK_UNVERIFIED` and A stays indeterminate.
- Signed statuses of the same account, carrying the echoed `effect_id`, resolve A
  to `accepted` (`RESOLVED_BY_AUTHENTICATED_STATUS`, provider reference and
  acceptance evidence recorded) and B to `failed` with its reservation released.
  A later drain makes no provider call.
- Process death after the effect marker: A is `dispatching` with its provider call
  in flight when the clock passes its lease. The next worker moves it to
  `indeterminate` (`LEASE_EXPIRED_AFTER_EFFECT_MARKER`) and does not resend. The
  dead worker's late "accepted" answer loses the generation CAS, so A stays
  indeterminate. A block turned on meanwhile causes no resend. Only the signed
  status resolves A to `accepted`. There are two provider calls in total, one per
  recipient.

The fake outbox now gives each row a distinct `effect_id`, matching the database
default `gen_random_uuid()`. Before, every fake row had an undefined `effect_id`,
so an echoed-effect-id lookup matched both rows and reported
`OPERATION_MATCH_AMBIGUOUS`.

Mutation proofs (command: `cd backend && NODE_PATH=... npx jest
src/communication/outbox/fr-023-gate-recheck.spec.ts --maxWorkers=3`). Each file was
restored from a saved copy:
- M1, indeterminate + accepted no longer resolved (`decideProviderStatus` returns
  a record): `Tests:       1 failed, 1 total` (Expected `applied`, Received
  `recorded`). Restored: `Tests:       1 passed, 1 total`.
- M2, signature check skipped in `SandboxHmacStatusVerifier`:
  `Tests:       1 failed, 1 total` ("Received promise resolved instead of
  rejected"). Restored: `Tests:       1 passed, 1 total`.
- M3, generation/state CAS dropped from `finishOutboxRow`, so a stale worker may
  complete: `Tests:       1 failed, 1 total` (Expected "indeterminate", Received
  "accepted"). Restored: `Tests:       1 passed, 1 total`.

Restriction: stays NOT_PROVEN (spec decision). The task asked whether a
conversation delivery must carry its message id through the outbox. The spec's
outbox row definition is "| `comm_outbox` / `comm_jobs` | `effect_id`,
`catalogue_operation_id`, `generation`, `lease_expires_at` | CAS completion |"
(feature-09, Data Model Requirements). It names no message id. The migration
that added the column (`20261110124551_09_comm_moderation_enforcement_evidence_expiry.sql`)
says: "Nullable: existing rows and non-conversation sends carry none." The only
enqueue path, `POST /communication/outbox` (`CommOutboxService.enqueue` to
`enqueueOutboxTx`), is a non-conversation SMS batch: a caller-sanitised raw `body`
and `learner_refs` with no message reference. No production code writes a
conversation message to `comm_outbox`. So the current enqueue has no message id
to write, and the spec does not require one on the outbox row. Delivering a
conversation message through the outbox would need a new input (the spec's
`DispatchDto {message_ref, ...}` of `POST /communication/dispatches`, not built).
That is a public-interface change and was not made. Conversations carry no
school id, so the message could not be held to the outbox's school predicate
either. Until that dispatch exists, the restriction gate (`message`-scope only)
cannot apply to any row reaching the worker through real enqueue, and the test
reaches it only through a hand-set `message_id`. FR-023 therefore stays
NOT_PROVEN with that reason. No enqueue code, migration or recipient set changed.

The builder's analysis below is kept as the record of what the test does cover.
The verifier re-ran the three mutations (block gate skipped, claim column
removed, restriction forced false) plus relationship, preference, quiet hours,
budget and entitlement mutations. Each failed the test and each restore passed.

### Builder's analysis (superseded verdict)

- Row: acceptance with its audit and outbox rows commits durably before dispatch.
  Workers claim with lease and compare-and-set and use operation-specific retry
  and reconciliation. Every mutable gate (relationship, preference, quiet hours,
  budget, entitlement, block, restriction) is rechecked before the effect.
- Requirement `BP-COMMS-PROVIDER-CHANNEL-001` (PRODUCT_SPEC line 1220): "Dispatch
  one already-authorized communication through one named SMS/email/other
  provider operation".
- `BP-BLUEPRINT-0301-R02-AC-001` (PRODUCT_SPEC line 9606): "Kill a Vercel worker
  before and after provider effect: durable acceptance/outbox survives, lease/CAS
  prevents duplicate claim, and mutable authority is rechecked before any retry
  effect."
- `BP-BLUEPRINT-0478-R04-AC-001` (PRODUCT_SPEC line 10402): "Crash after message
  acceptance before provider dispatch; durable audience and recipient records
  survive and provider/read states remain distinct."
- Coverage judgement: together the two criteria cover durable acceptance before
  dispatch, lease/CAS, the retry path and the recheck of mutable authority. Two
  parts of the row are not named in their text: the audit row and
  "reconciliation". The test asserts both anyway: the acceptance audit fact, and
  an indeterminate outcome that is never resent. This is a judgement call and is
  listed as an open question for the owner.
- Title: `backend/src/communication/outbox/fr-023-gate-recheck.spec.ts`:
  `BP-BLUEPRINT-0301-R02-AC-001 FR-023: acceptance with its audit and outbox rows
  commits before any provider call, the worker claims with a lease and
  compare-and-set and never resends an indeterminate effect, and relationship,
  preference, quiet hours, budget, entitlement, block and restriction are each
  rechecked before the effect so a gate turned refusing stops the send`.
- What it asserts, through the real CommOutboxService, CommOutboxWorkerService
  and recheckOutboxRow (the fakes are only the in-memory database and the
  provider adapter):
  1. One acceptance transaction writes two queued outbox rows and the `CREATE
     comm_outbox_batch` audit fact. No provider call happens before a drain.
  2. Two workers draining at once produce exactly two provider effects, one per
     recipient. The claim SQL uses `FOR UPDATE SKIP LOCKED`, bumps the
     generation and returns `o.message_id`.
  3. A provider timeout leaves the row `indeterminate`
     (`PROVIDER_OUTCOME_UNKNOWN`), and a second drain does not resend it.
  4. Each gate is turned refusing after acceptance, and the drain then suppresses
     or defers that row with no provider effect for it:
     - relationship revoked: `RELATIONSHIP_NOT_CURRENT`
     - preference opt-out: `PREFERENCE_OPTED_OUT`
     - quiet window now in force: deferred, with `not_before` set and a
       `QUIET_HOURS_DEFERRED` audit fact
     - budget gone: `BUDGET_NOT_CURRENT`
     - entitlement refused: `SMS_NOT_ENTITLED`
     - recipient blocks sender: `RECIPIENT_BLOCKED`
     - message-scope moderation restriction in force: `MODERATION_RESTRICTED`
     For the per-recipient gates, the other recipient is still sent.
  5. A retry is rechecked too. A worker died before the effect marker (expired
     lease) and the relationship was revoked meanwhile. The reclaimed row is
     suppressed and not sent.
- Product defect found and fixed. The worker claim
  (`comm-outbox-transition.helper.ts`) did not return `o.message_id`, so
  `recheckOutboxRow` never saw a row's message. Through the real worker the
  restriction gate could therefore never fire. The fix adds `o.message_id` to
  the claim's RETURNING list. Tenant and school predicates are unchanged.
  Enqueue does not fill `message_id` yet, so today no outbox row carries a
  message.
- Mutation proofs (command: `cd backend && NODE_PATH=... npx jest
  src/communication/outbox/fr-023-gate-recheck.spec.ts --maxWorkers=3`):
  - Block gate skipped (`findBlockedRecipientIds` returns an empty set first):
    `Tests:       1 failed, 1 total` (Expected "RECIPIENT_BLOCKED", Received
    null). Restored with `git show HEAD:./src/communication/user-block-rules.helper.ts`:
    `Tests:       1 passed, 1 total`.
  - Restriction gate skipped (`isMessageRestricted` returns false):
    `Tests:       1 failed, 1 total` (state "accepted" instead of "suppressed").
    Restored with `git show HEAD:./...comm-moderation-restriction-enforce.helper.ts`:
    `Tests:       1 passed, 1 total`.
  - Claim column removed (the claim reverted to its HEAD text without
    `o.message_id`): `Tests:       1 failed, 1 total` (Expected substring:
    "o.message_id"). Restored from a saved copy, because HEAD is the pre-fix
    text: `Tests:       1 passed, 1 total`.

## FR-022: NOT_PROVEN (no ids added)

- Row: in-app, push, SMS, email, WhatsApp and voice are independent capabilities
  with their own provider, legal, privacy, accessibility, cost and outcome
  semantics. An installed SDK or a named provider neither enables a channel nor
  makes it a fallback.
- `BP-BLUEPRINT-0281-R01-AC-001` (line 9494): "Installing SMS or push does not
  enable it or make it a fallback; ordinary channel admission cannot grant
  emergency override or voice-recording authority."
- `BP-BLUEPRINT-0289-R01-AC-001` (line 9570): "A valid SMS account with expired
  pricing or unsupported purpose cannot dispatch; email's separate admitted
  contract remains usable and only official integration paths are allowed."
- Stop reason: the acceptance text names only SMS, push and email. It does not
  cover the row's per-channel provider, legal, privacy, accessibility, cost and
  outcome semantics, and it does not cover in-app, WhatsApp or voice. Existing
  evidence is partial:
  - SMS: `sms-channel-admission.spec.ts`.
  - SMS, push, email and WhatsApp provider admission: the FR-013 0281 test in
    `fr-013-provider-channel-cross.spec.ts`.
  - Voice credentials: `voice/fr-020-voice-contact.spec.ts`.
  - In-app: has no provider path to test.
  - WhatsApp: has no provider implementation at all.
- Guard applied: the only crediting title, `sms-channel-admission.spec.ts`
  describe, now reads `NOT_PROVEN: BP-COMMS-PROVIDER-CHANNEL-001 FR-022 in-app,
  push, email, WhatsApp and voice not proven here (SMS only): ...`.

## FR-025: NOT_PROVEN (no ids added)

- Row: rich content passes an allowlisted versioned sanitizer. Attachments use
  the Feature 15 file lifecycle, never a public or provider URL.
- `BP-COMMS-MESSAGE-LIFECYCLE-AC-001` (line 6068): "Edit, retract and moderate a
  message containing hostile rich content: versioned sanitized content and
  lawful retained evidence survive while unauthorized viewers see only the
  permitted projection."
- `BP-FILE-ATTACH-AC-001` (line 458): "cross-tenant/caller/record,
  rejected/quarantined/expired object, duplicate link and record revocation
  cannot attach or reveal bytes". The "never a public URL" clause is only in
  `BP-BLUEPRINT-0062-R02-AC-001` (owner BP-FILE-ATTACH-001, line 8294): "Submit a
  public URL or caller bucket/path as attachment identity: reject; ...".
- Product defects found by the new tests and fixed minimally:
  1. A versioned edit (`message-edit.helper.ts`, POST `/messages/:id/versions`)
     stored the raw body in the message and in the new version. Both now pass
     `sanitizeMessageForHistory`.
  2. The legacy edit route (`conversations-crud.service.ts`, PATCH
     `/conversations/messages/:id`) stored the raw body. It is now sanitized.
  3. Attaching (`messages-attachment.helper.ts`) accepted a QUARANTINED or
     REJECTED upload. The lookup now requires `lifecycle_state: 'USABLE'`.
     Tenant, uploader, category and deletion predicates are kept. The existing
     exact-where assertion in `messages-send.service.spec.ts` gained that
     predicate.
  - Defect exposure (command: `npx jest src/messages/messages-sanitized-send.spec.ts
    --maxWorkers=3`, with the three files at their HEAD text):
    `Tests:       3 failed, 3 passed, 6 total`. With the fixes in place:
    `Tests:       6 passed, 6 total`.
- Stop reason (whole row not met):
  - Announcement content, communications-compose bodies and templates are
    stored without the sanitizer.
  - The attachment identity is still the caller-supplied signed storage path,
    which `BP-BLUEPRINT-0062-R02-AC-001` rejects.
  - No duplicate-link or record-revocation check exists.
  - `freshMessageAttachmentUrl` returns a legacy stored `attachments.url` and
    signs `file.path` (the staging object), not the promoted copy, with no
    USABLE check.
- Titles now read `NOT_PROVEN: BP-COMMS-MESSAGE-LIFECYCLE-001 FR-025 (...)` and
  `NOT_PROVEN: BP-FILE-ATTACH-001 FR-025 (...)`. They are describe titles, and no
  `it` title carries an id or the FR label.

### Round 2: record-boundaries attachment accepted non-USABLE files (major, fixed)

- Defect: `backend/src/record-boundaries/messages/message-attachment-accept.helper.ts`
  (`assertAcceptedAttachments`, used by the direct and class message services)
  bound any confirmed chat-attachment row of the sender. It did not require
  `lifecycle_state` USABLE, so a RESERVED, QUARANTINED, SCAN_PENDING, REJECTED,
  EXPIRED, CLEANUP_PENDING, PURGED or CONFLICT file (the states in
  `file_records_lifecycle_state_check`, migration
  `20261110124401_54_file_lifecycle_issued_documents.sql`) could attach. This is
  the same defect class as the sibling `messages-attachment.helper.ts`.
  `BP-FILE-ATTACH-001` requires "one conclusively usable object", and its
  `BP-FILE-ATTACH-AC-001` says a "rejected/quarantined/expired object ... cannot
  attach". Feature 31 FR-027 counts an "attachment failure" among the cases that
  must not disclose or fabricate delivery.
- Fix: the lookup now also requires `lifecycle_state: 'USABLE'`. The tenant,
  uploader, category and deletion predicates are unchanged. A non-usable file is
  refused like a missing id, with the same `MESSAGE_ATTACHMENT_NOT_ACCEPTED` code
  and message, and the whole message is refused.
- Test: `message-attachment-accept.lifecycle.spec.ts`. An in-memory `file_records`
  double evaluates the helper's own where clause. A USABLE own file is accepted.
  Each of the 8 other states is refused for the owning tenant, alone and next to
  a USABLE file. Another tenant's file, USABLE or not, gets the same refusal
  string as an own QUARANTINED file. No title carries a requirement id or FR
  label, so no row is credited.
- Mutation proofs (command: `npx jest
  src/record-boundaries/messages/message-attachment-accept.lifecycle.spec.ts
  --maxWorkers=3`), each restored from a saved copy:
  - M4, USABLE predicate removed (the pre-fix behaviour):
    `Tests:       9 failed, 1 passed, 10 total`. Restored:
    `Tests:       10 passed, 10 total`.
  - M5, tenant predicate removed: `Tests:       1 failed, 9 passed, 10 total`.
    Restored: `Tests:       10 passed, 10 total`.
- Who receives a message changes in one way only: a direct or class message
  carrying a non-USABLE attachment is now refused, so nobody receives it.
  Recipients of every other message are unchanged.

## Out of scope (unchanged)

FR-024 (no registered id covers it fully) and FR-016 (undecided restored-version
projection).

## Module and gate runs

- `npx jest src/communication src/messages src/common/validation --maxWorkers=3`,
  run before and again after the eslint `--fix` formatting pass, both times:
  `Test Suites: 235 passed, 235 total`, `Tests:       2719 passed, 2719 total`.
- Type check: the whole-project `tsc --noEmit -p tsconfig.json` ran out of memory
  on this shared host (`tsc exit=134`). A targeted tsc over the five changed
  source files and their import graph (a scratch tsconfig extending
  `backend/tsconfig.json`; specs are excluded from the project tsconfig anyway)
  returned `tsc exit=0`. A full type check is still owed by CI or the canonical
  run.
- `npx eslint --fix --max-warnings=0 <9 changed backend files>`: `eslint exit=0`.
  The fix pass also reformatted pre-existing prettier violations and removed one
  pre-existing unnecessary `as Prisma.InputJsonValue` in `message-edit.helper.ts`.
- `python3 features/check_specs.py . BPA-COMMUNICATION-MODERATION`:
  `"problems": 0`. The whole-repo run reports 19 problems, all pre-existing and
  in other features (ICT support, alumni and library anchors).
