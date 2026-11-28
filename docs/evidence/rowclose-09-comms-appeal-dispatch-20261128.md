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
