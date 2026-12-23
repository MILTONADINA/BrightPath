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
| waiting | queued only if the queue will replay it and it has no stored error; syncing (not acknowledged) | sending; queued or pending unless its retries are used up | sending; pending with no stored error |
| needs attention | conflict, attention; queued that is held (never replayed) or has a stored error | rejected, conflicted, unauthorized, unsupportedVersion, changedAuthority; queued or pending with retries used up | conflict; pending with a stored error |
| unknown outcome | indeterminate | indeterminate, and any unrecognised state | indeterminate |
| locked | quarantine, or a row the queue cannot restore | a row the store cannot open (operation, seal, corrupt) | locked, or a row the codec refuses |
| not counted | syncing and acknowledged | committed | done |

One logical operation is one intent id inside the scope. When two stores hold it, the strongest state wins:
locked, then needs attention, then unknown outcome, then waiting.

"Needs attention" in the section counts needs attention, unknown outcome and locked together.

Held records (repair round, feature 27 FR-005 custody). A queued record whose operation the queue will not replay
by itself is held: it needs attention in both places, not "waiting to send". Under the current release that is every
queued record. One school only: the section, the listed items and the queue's cards show the signed-in school's
work; a record bound to no school is counted and shown in neither.

**Superseded (ruled 2026-12-23).** "Shown in neither" hid unsent work for good. A record with no school is still no
school's work and is not counted by the section, but "Needs attention" now lists it for its own person and tenant under
"Cannot be matched to a school". See `flutter-reset-path-20261222.md`, round 4.

A stored error (second round, FR-024). A queued record that an error already touched needs attention, as
`needsAttention` in `sync_attention_state.dart` has it for the queue. A pending outbox row with a stored error does
too: a refused sign-in (401) stays `pending` there and the error is its only trace. A typed intent needs attention
only once its retry budget is used up (`SYNC.RETRY.EXHAUSTED`); queue-full, rate-limit and dependency deferrals also
store a code but are retried by the dispatcher, so they stay waiting. A send in flight stays waiting.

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

`/offline/attention` (second round) shows the queue's cards and then every item of this projection that has no card,
work needing a person first. "Nothing needs attention" is said only when every store was read and none holds work;
an unreadable queue with items elsewhere lists them and says the list may be short. A locked (denied) list shows
nothing. The typed outbox store now notifies its own writes, so an open screen re-reads.

## Known limits

- An item without a queue card has no action on the attention screen, and "copy details" and the support screen
  still cover the queue's items only.
- A typed intent is locked when the store cannot open it, and only opening it shows that. With the default refusing
  sealer every retained intent therefore reads as locked, and each re-read opens every outstanding payload (the
  plaintext is discarded). `IntentStore.watchAttention` keeps payloads sealed.
- Only stored states are read. A lock that is derived at send time (an expired preload window, a stale capture
  generation) shows once the owning engine records it.
- The replay rule is stated twice: the queue store's default and `offlineRecordReplayRuleProvider`. Both are
  `FIRST_SCHOOL_PORTAL_V1`, which admits nothing; a release that admits an operation must change both.
- A record with an empty `organization_id` (written before school binding) is kept on the device, and neither
  counted nor shown. **Superseded (2026-12-23):** it is still not counted by the section; "Needs attention" lists it
  apart.
- Device behaviour (TalkBack, VoiceOver, a real encrypted store) is not proven by host tests.

## Verification

Host runs only, `flutter test --concurrency=2` one file at a time, `flutter analyze` for the app
(`No issues found!`), `scripts/code-quality-subgates.py god-files` (PASS). Criterion by criterion, with the failing
and passing lines: `flutter-offline-attention-report.json`.
