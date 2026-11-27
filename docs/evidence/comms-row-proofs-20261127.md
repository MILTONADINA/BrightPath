# Feature 09 row proofs: FR-022, FR-023, FR-025 (2026-11-27)

All three rows remain NOT_PROVEN after independent verification; see the FR-023
section.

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
