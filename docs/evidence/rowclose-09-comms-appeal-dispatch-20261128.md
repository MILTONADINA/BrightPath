# Row close: feature 09 FR-016, FR-023, FR-022, FR-024 (2026-11-28)

Branch `feature/rowclose-09-comms-appeal-dispatch-20261128`, from the dev tip
`f1f8335526`. Spec: `features/feature-09-communication-moderation.md`.

## FR-016 (BP-COMMS-REPORT-001 and its four acceptance criteria)

Kind: (a), the documents specify the missing behaviour.

Sentences relied on:

- `features/feature-09-communication-moderation.md:666`: "conflicted moderators
  cannot access the case, subject/reporter data stays minimized, and successful
  appeal restores the appropriate version without deleting held evidence".
- `features/feature-09-communication-moderation.md:667`: "\"the appropriate
  version\" is tested as: the most recent message version that the upheld appeal
  outcome names, projected through the current audience and purpose rules (FR-009);
  a version the outcome does not name, or an audience the current rules exclude, is
  not restored".
- `features/feature-09-communication-moderation.md:704` (BP-BLUEPRINT-0479-R02-AC-001):
  "an authorized edit or retraction appends the permitted view change while minimum
  held evidence and prior lawful history remain intact". Used for the one rule the
  AC does not state directly: a sender edit or retraction made after the
  restoration is a new permitted view change, so the live row is read again.
- `BLUEPRINT.md:2243-2244` (10.1): a message binds "server-derived
  participants/audience".

The decision-log entry `features/feature-09-communication-moderation.md:399` still
says "FR-016 (the restored-version projection is an undecided design)". Lines
666 and 667 now pin that projection. That sentence is decision-log text and this
lane may not change it, so the CTO should retire it.

What was missing: `recheckVersion` refused every `message_version` remedy because no
read path projected a restored version. After a restoration lifted the restriction,
readers would have seen the live content, which the outcome never named.

What was built:

- `backend/src/messages/message-restored-version.helper.ts` (new). The read
  projection of a restored version. For a page of message ids it finds the reports
  on those messages (tenant + message predicate), then the newest `message_version`
  remedy recorded `restored` for those cases (tenant + case predicate), then the
  version row (tenant + message + version id). The message is read with that
  version's `content_sanitized` in place of its live content. A version appended
  after the remedy's `checked_at` (a later authorized edit or retraction) gives the
  live row back. Every lookup is bounded to 1000. If a lookup overflows, the result
  is `complete: false`, and the caller then shows the whole page as moderated (fail
  closed). Nothing is written.
- `backend/src/messages/message-visibility.helper.ts`: `projectMessagesForViewer`
  (used by conversation history, conversation detail and the read-service last
  message) applies the projection. The new `withRestoredContent` is shared.
- `backend/src/messages/messages-conversation-list-page.helper.ts`: the
  conversation-list preview applies the same projection.
- `backend/src/communication/moderation/comm-moderation-remedy-check.helper.ts`:
  `recheckVersion` now records `restored` for the most recent version the upheld
  outcome names. It still refuses an unnamed version, a superseded named version
  (`not_restored_version_not_named`) and a version of another message
  (`not_restored_not_in_case`). The refusal of a restoration whose version remedies
  are all unrestorable is unchanged (`comm-moderation-restore.helper.ts`; only the
  comment changed).
- Audience: the projection runs only after each read path's per-viewer
  visibility (membership, blocks, relationships, suppressions). A restriction still
  in force still withholds the message.
- Test fakes gained a `comm_message_reports.findMany -> []` stub. These are the
  eight read-path specs whose hand-built Prisma fake lacked the table the new
  lookup reads. No assertion was changed or removed.

Proof test (`backend/src/communication/fr-016-report-rows.spec.ts`): `NOT_PROVEN`
is removed from all six FR-016 titles. The sixth test is replaced by
`BP-BLUEPRINT-0296-R02-AC-001 FR-016: a successful appeal restores the most recent
version the outcome names as the read projection, never the live content, an older
or foreign version, another tenant or a later authorized edit`. It drives the real
report, moderation (triage, decide, restrict, appeal, resolve, restore) and read
projection over one in-memory store. One assertion covers all of the following:

- the message is withheld while restricted;
- restoring only the superseded named version 2 is refused and writes no step;
- version 3 is `restored` and the foreign version is `not_restored_not_in_case`;
- readers then see `version 3`, never the live abusive body;
- another tenant's read gets no restored projection;
- a later authorized edit is read live;
- no version row was written or removed by the restoration.

Mutation proofs (each restored afterwards; restored run `Tests: 6 passed, 6 total`):

1. `recheckVersion` returns `not_restored_version_not_named` for the latest named
   version: `Tests: 1 failed, 5 passed, 6 total` (the proof test above).
2. `withRestoredContent` returns the live row: `Tests: 1 failed, 5 passed, 6 total`
   (`afterRestore` received the live body).
3. The later-edit check is ignored in `message-restored-version.helper.ts`:
   `Tests: 1 failed, 5 passed, 6 total`.

CTO regeneration: none. No controller, DTO, migration or generated file changed.

Open questions:

- Attachments: the restored projection replaces the body only. The live row's
  attachment stays governed by the `file_access` remedy and the file lifecycle, as
  before this change. Should a restored version also carry the attachment set it
  had? Today a version stores no attachments, so answering yes needs a migration.
- Retire the decision-log sentence quoted above.

## FR-023 (BP-BLUEPRINT-0301-R02-AC-001, BP-BLUEPRINT-0478-R04-AC-001)

Kind: (b). The dispatch operation's inputs are undecided, so nothing was built that
would pre-empt the decision. The NOT_PROVEN reason now names the exact gap.

Sentences relied on:

- `features/feature-09-communication-moderation.md:215` (API table): "`POST` |
  `/communication/dispatches` | `DispatchDto {message_ref, audience_ref, channels[],
  intent_id}` | `202 {operation_refs[]}` | `communication.dispatch` per channel;
  entitlement and budget".
- `features/feature-09-communication-moderation.md:98` (the row): "Message and
  audience acceptance, with its audit and outbox rows, MUST commit durably before
  dispatch; ... recheck every mutable gate (relationship, preference, quiet hours,
  budget, entitlement, block, restriction) before the effect."
- `features/feature-09-communication-moderation.md:166`: "The audience is
  server-derived from current relationship, resource and purpose; a caller-supplied
  recipient list ... never expands it."
- `features/feature-09-communication-moderation.md:242`: every tenant-scoped table
  carries `tenant_id` and the ADR-006 leaf `organization_id`; "a `NULL`
  `organization_id` is never a wildcard".
- `BLUEPRINT.md:3863-3866` (17.7): "Conversation/message acceptance and the
  server-derived audience snapshot commit durably before per-recipient/channel
  dispatch. Each operation revalidates current relationship, purpose,
  preference/legal basis, provider and budget at effect time."

Why the operation cannot be built from the documents:

1. `audience_ref` is named only in the DTO cell of line 215. No spec sentence, data
   model row or BLUEPRINT clause says what it refers to: a learner, a conversation,
   a stored audience snapshot or a relationship set. (`grep -n audience_ref` finds
   only line 215.)
2. A conversation message has no school and no purpose. `conversation_messages` and
   `conversations` (`backend/prisma/schema.prisma:1688`, `:2253`) have no
   `organization_id` and no `purpose` column. Every `comm_outbox` row requires
   `organization_id`, `purpose` and `recipient_relationship_id`
   (`backend/prisma/schema.prisma:1908-1939`). So the school predicate, the purpose
   and the recipient relationship of a conversation dispatch would have to be
   invented.
3. Conversation recipients are participant user ids. The outbox recipient is a
   purpose-specific guardian relationship. No document maps one to the other.

Proof tests (`backend/src/communication/outbox/fr-023-gate-recheck.spec.ts`):

- The existing whole-row title keeps `NOT_PROVEN`; its reason is rewritten to the
  gap above. Its body is unchanged.
- New: `NOT_PROVEN: BP-BLUEPRINT-0478-R04-AC-001 FR-023 (POST
  /communication/dispatches needs an owner decision on audience_ref, school scope
  and purpose of a conversation dispatch): the communication/dispatches controller
  declares only the GET state read, so no conversation dispatch can be accepted`.
  It asserts what is true today, from Nest route metadata.

Mutation: not applicable. The row stays uncredited, and the new test asserts that
an operation is absent.

CTO regeneration: none.

Open question for the owner (one line): for `POST /communication/dispatches`, what
does `audience_ref` denote, and from which school, purpose and recipient
relationship is a conversation message dispatched, given that conversations have
no school or purpose?

- If the answer is "the conversation's current participants under a school and
  purpose fixed on the conversation", it needs a forward migration adding
  `organization_id` and `purpose` to conversations (or a dispatch audience snapshot
  table). It also needs a participant-to-recipient-relationship rule, the catalogue
  admission of `communication.dispatch`, and the endpoint with a DTO, response DTO,
  idempotency and per-channel capability.
- If the answer is "a learner's purpose relationships", it needs a rule that ties
  the message's conversation to that learner and school (otherwise any message
  could be sent to any learner's guardians), then the same endpoint work.
- If the answer is "a stored audience snapshot", it needs that table (the spec's
  data model has none) with RLS and a real-engine test, then the endpoint work.

## FR-022 (no requirement id on the row)

Kind: (b). This is a specification gap: several candidate ids exist and none covers
the whole row. No id was added and no code changed.

Row (`features/feature-09-communication-moderation.md:97`): "In-app, push, SMS,
email, WhatsApp and voice MUST be independent capabilities with their own provider,
legal, privacy, accessibility, cost and outcome semantics; installing an SDK or
naming a provider MUST NOT enable a channel or make it a fallback (BLUEPRINT.md
chapter 10 preamble)."

BLUEPRINT source (`BLUEPRINT.md:2237-2240`): "In-app, push, SMS, email, WhatsApp and
voice are independent capabilities with different provider, legal, privacy,
accessibility, cost and outcome semantics. None is currently enabled or a universal
fallback merely because it is popular, installed or named."

Candidates found:

- `features/feature-09-communication-moderation.md:583` maps that preamble span
  (`BP-CAND-0281`, L2233-2241) to two parents, `BP-COMMS-EMERGENCY-001` and
  `BP-COMMS-PROVIDER-CHANNEL-001`.
- `BP-BLUEPRINT-0281-R01-AC-001` (line 834) and `BP-BLUEPRINT-0281-R02-AC-001`
  (line 770) both read "installing SMS or push does not enable it or make it a
  fallback". They cover only SMS and push, and only the second clause.
- `BP-BLUEPRINT-0289-R01-AC-001` (line 867) covers the SMS account and email
  contract.
- No id covers in-app, WhatsApp or voice, or the per-channel provider, legal,
  privacy, accessibility, cost and outcome semantics of sentence 1.

So several ids fit, each only in part. Under the task rule ("if none or several
fit, do not invent or pick") and the CTO decision SUMMARY ROW IDS
(`features/feature-09-communication-moderation.md:400`: "FR-022 and FR-024 carry no
ids: FR-022 sentence 1 ... map to no registered id"), the row keeps no id and stays
uncredited.

Open question (owner/CTO): register one requirement id for chapter 10's per-channel
independence (all six channels, each with its own provider, legal, privacy,
accessibility, cost and outcome contract), or accept that FR-022 cites both
`BP-BLUEPRINT-0281-R01-AC-001` and `BP-BLUEPRINT-0281-R02-AC-001` and say which
requirement owns in-app, WhatsApp and voice. The first needs a register and
`docs/product/PRODUCT_SPEC.md` change; the second needs a decision-log amendment.
Either way, a proof then needs per-channel admission evidence that is not modelled
today: channels are settings flags.

## FR-024 (no requirement id on the row)

Kind: (b). This is a specification gap: no single registered id covers the row. No
id was added and no code changed.

Row (`features/feature-09-communication-moderation.md:99`): "Every send, block,
report, moderation step, preference change and emergency action MUST be authorized
by an explicit capability plus current relationship, resource and purpose (never a
role label); the legacy `communication_role_permissions` role matrix MUST NOT be the
authority."

BLUEPRINT source (`BLUEPRINT.md:843-846`): authorization "resolves the exact
operation, tenant, leaf school, resource/relationship, purpose, time, entitlement and
elevation conditions. A role label, token claim, client guard, plan string or RLS
policy is never complete authorization."

Candidates found:

- `BP-BLUEPRINT-0479-R02-AC-001` (line 703): "ordinary priority and role labels
  grant neither authority". This covers moderation and emergency only, not send,
  block, report or preference.
- `BP-COMMS-*-AC-001` as a family (conflict C3, line 620). This is one per action,
  not one id.
- No id names the retirement of `communication_role_permissions` (sentence 2).

The CTO decision at line 400 already records that "FR-024 sentence 1 ... and
sentence 2 (retirement of `communication_role_permissions` as authority) map to no
registered id". The row stays uncredited.

Open question (owner/CTO): register one cross-cutting id for "capability plus
relationship, resource and purpose for every communication action; the role matrix
is not authority". That needs a register and PRODUCT_SPEC change. The measured gap
in `row-gaps-v2.py` (2026-11-19) says role-label permissions remain and the
relationship and purpose predicates are incomplete. Today
`backend/src/communication/comm-send-permission.guard.ts:43-50` requires a
capability first and lets the `communication_role_permissions` matrix only narrow
a send. This change did not re-measure the other actions (block, report,
preference, emergency), so a whole-row proof still needs that audit.
