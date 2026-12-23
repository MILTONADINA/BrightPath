# Native Offline section: unified offline-work projection

Implements existing requirements only: feature 57 FR-024 and FR-025 (BP-OFFLINE-STATUS-UX-001) and feature 27
US-27.4. It is step 2 (projection half) and test M2 of the 2026-12-21 offline decision note (commit d5f2530375).
No author, drain, row, custody rule, schema or release admission changes. Nothing here enables an operation.

## State contract (written before the screen code)

Scope is (principal, tenant, leaf school) of the signed-in session. Every read carries all three predicates.

Stores:

| Store | Table | Operation id as stored |
| --- | --- | --- |
| records | `offline_operation_records` | native catalogue id |
| intents | `offline_intents` | backend wire id, mapped by a closed map |
| outbox | `operation_outbox` (created lazily by the outbox feature; this projection never creates it) | native catalogue id |

Intent map: `attendance_records.upsert` to `attendance.capture.commit`, `grades.upsert` to `grade.entry.record`,
`security_rounds.upsert` to `security.round.record`. Deletes and unknown ids have no catalogue operation: they keep
their wire id, which no boundary admits, so they are summarised and never dropped.

Work state of one stored row:

| Work state | records | intents | outbox |
| --- | --- | --- | --- |
| waiting | queued, syncing (not acknowledged) | queued, sending, pending | pending, sending |
| needs attention | conflict, attention | rejected, conflicted, unauthorized, unsupportedVersion, changedAuthority | conflict |
| unknown outcome | indeterminate | indeterminate, and any unrecognised state | indeterminate |
| locked | quarantine, or a row the queue cannot restore | a row the store cannot open (operation, seal, corrupt) | locked, or a row the codec refuses |
| not counted | syncing and acknowledged | committed | done |

One logical operation is one intent id inside the scope. When two stores hold it, the strongest state wins:
locked, then needs attention, then unknown outcome, then waiting.

"Needs attention" in the section counts needs attention, unknown outcome and locked together.

Screen states:

| State | When | What the section shows |
| --- | --- | --- |
| checking | first read, or the signed-in scope just changed | "Checking saved work"; never Ready, a count, or the previous scope's counts |
| empty | every store read, no rows | Ready, or the V1 empty message |
| queued | waiting rows only, admitted operation | "n waiting to sync" |
| needs attention / unknown outcome / locked | any such row | "Needs attention" |
| unreadable store | a table exists but cannot be read, or the database cannot be reached | a notice that counts may be incomplete, with Try again; an entry never says Ready or a waiting count |
| scope unknown | principal, tenant or school missing | same as unreadable: nothing is read, nothing is claimed |
| unadmitted work | rows whose operation the boundary does not admit | one "Needs attention" summary with a count per work state and a link to `/offline/attention` |

A table that does not exist is empty. A read error is not.

## Known limits

- The outbox writes through `customStatement`, which does not notify drift streams. The section re-reads the outbox
  when it is opened, on Try again, and whenever one of the two registered tables changes.
- `/offline/attention` reads only the legacy queue, so it does not list typed intent or outbox rows.
- A typed intent is locked when the store cannot open it, and only opening it shows that. With the default refusing
  sealer every retained intent therefore reads as locked, and each re-read opens every outstanding payload (the
  plaintext is discarded). `IntentStore.watchAttention` keeps payloads sealed.
- Only stored states are read. A lock that is derived at send time (an expired preload window, a stale capture
  generation) shows once the owning engine records it.
- A queued record that carries an error is "waiting" here; the attention screen lists it as attention.
- A record with an empty `organization_id` (written before school binding) matches no school and is not counted.
- Device behaviour (TalkBack, VoiceOver, a real encrypted store) is not proven by host tests.

## Verification

Host runs only, `flutter test --concurrency=2` one file at a time, `flutter analyze` for the app
(`No issues found!`), `scripts/code-quality-subgates.py god-files` (PASS). Criterion by criterion, with the failing
and passing lines: `flutter-offline-attention-report.json`.
