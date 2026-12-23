# Native reset path: one way to delete failed offline work

Requirements: feature 57 FR-023 and FR-025 (`BP-OFFLINE-REPAIR-001`, `BP-OFFLINE-STATUS-UX-001`).
Base: `44978dfb4c`. No new clause; no localisation key, endpoint or release admission added.

## Finding confirmed before the change

- The banner's Discard deleted after its own dialog: no repair policy, no server advisory.
- The banner is mounted in `MaterialApp.builder` (`apps/flutter/lib/app_root.dart`), above the
  Navigator and every Overlay. A probe in that mount threw `No Overlay widget found` for the
  "Dismiss" tooltip as soon as failed changes existed. Every earlier banner test mounted it as
  `home:`, inside both, so none saw it.

## Design

The banner holds no delete logic. With a policy that does not permit a reset it says the action is
not enabled and goes nowhere. Otherwise it opens the Sync Repair screen, whose button is the only
caller of the queue delete, through `resetOwnFailedIntents`.

## State contract (written before the screen code)

Every message is a live region and comes from the app localisation.

| State | When | What the user gets | Deletes |
|---|---|---|---|
| not permitted (banner) | policy does not permit a reset | `syncActionNotEnabled` | nothing |
| not permitted (screen) | policy permits no effect | `syncActionNotEnabled`, no reset button | nothing |
| nothing to delete | no own failed row | reset button disabled; `syncRepairNoAttention` if rows left while the dialog was open | nothing |
| confirm | before any request | warning with the count; export offered when the policy permits it | nothing |
| export chosen | from the confirmation | own failed rows copied; `syncRepairExportDone` | nothing |
| loading | advisory in flight | progress indicator and `loading`; reset button disabled | nothing yet |
| advisory failed | refused or lost reply | `syncRepairAdvisoryFailed`; a retry reuses the same intent identity | nothing |
| offline | no connection | same as advisory failed | nothing |
| list changed | a failed row appeared that the warning did not count | the confirmation opens again with the new count | nothing |
| account changed | signed-in owner differs from the one warned | the reset stops | nothing |
| done | advisory acknowledged | `syncRepairDone` with the count | own tenant and owner failed rows |

A retry reuses the intent only while the disclosed count and recovery point are unchanged and the
same principal is signed in. New facts are a new decision and get a new intent, so one idempotency
key never carries two different bodies.

## What the shipped mount did

With the Overlay fixed and the old Discard still in place, every new test in the app mount failed
with `Navigator operation requested with a context that does not include a Navigator`. In the app
the old banner button could not open its dialog, so it deleted nothing. The delete without policy
or advisory was reachable only where a test mounted the banner as `home:`. Both are closed now.

Release builds and the Overlay, from the Flutter 3.50.1 source and not from a run: the check that
threw at build (`raw_tooltip.dart`, `assert(debugCheckHasOverlay(context))`) is stripped in
release, and the lookup in `overlay.dart` is lazy. A release build would likely have drawn the
banner and thrown only when the tooltip was shown. Not verified on a device.

## Evidence

Red was taken on the base code plus the Overlay fix; green on commit `2293b3489c`.

| Run | Result |
|---|---|
| `sync_status_banner_overlay_test.dart` before the fix | `No Overlay widget found.` (+0 -1) |
| `reset_path_banner_test.dart` before the change | +0 -14 |
| `reset_path_census_test.dart` before the change | +0 -2, `Actual: ['lib/features/sync_repair/sync_failed_actions.dart']` |
| `reset_path_banner_test.dart` after | `+16: All tests passed!` |
| `reset_path_census_test.dart` after | `+2: All tests passed!` |
| `flutter analyze` (whole app) | `No issues found!` |

Mutants, one at a time, each restored (`git status` clean afterwards):

| Mutant | Failed |
|---|---|
| principal check removed | both account-changed tests |
| new-failed-row check removed | both AC4 change-while-resetting tests |
| check after the acknowledgement removed | AC4 in flight, account changed in flight |
| pending intent never reused | AC2 offline, refused, lost |
| banner policy check removed | AC1 banner |
| export offered without the policy | AC4 no-export policy |
| warning not a live region | `feature57_native_rows_e_test.dart` |
| tenant dropped from the delete | AC3, with AC2, AC4 and the loading test |
| delete before the acknowledgement | AC3 (`Expected: <4> Actual: <3>`), with AC2, AC4 and others |

The overlay test was run again on the final source: `+1: All tests passed!`.

## Round 2

| Item | Failing line before | After |
|---|---|---|
| delete only the warned row ids | `Expected: Set:['own-pending'] Actual: Set:[]` | pass |
| a failed delete says so | `PlatformException(storage_write_failed)`, message not found | pass |
| banner and warning words localised | `Found 0 widgets with text "[failed 1]"` | pass |
| no conflict discard from the indicator | census `Actual: ['lib/shared/widgets/sync_status_indicator.dart']`; 7 indicator tests | 27 pass |

Mutants: keep-mine mapping `stays` to `failed`, and the in-sheet message removed; each failed one
test and was restored with `git status` clean. Final runs: `test/features/sync_repair` 58,
banner, disclosure and replay files 39, rows, indicator and locale files 44 then indicator 27, all
passing; `flutter analyze` reports no issues.

## Round 3 (rulings of 2026-12-23)

### Correction of the earlier "DONE"

As written to the CTO: "in the production router /sync/conflicts and /sync/repair are unreachable
for everyone. They have no capability rule, and isRouteAdmitted refuses a route with no rule. My
probe through routerProvider: /sync/conflicts -> /capability-unavailable. So today "Review the
conflict", the strip's "Review" and (under a permitting policy) the banner's Discard all land there.
My rounds 1-2 tests used a bare router and missed it; my earlier "DONE" overstated what a person can
reach." Rounds 1 and 2 above must be read with this.

Route check: none of the routes was closed on purpose. They had no rule; the admission rules and the
sync screens landed the same day, 2026-11-12. `/offline` was refused too.

### What changed

- A conflicted row the server cannot resolve offers "Use the server version" on `/sync/conflicts`:
  confirmed, copy first, that row only, no server call of its own. Open editors reload first; if one
  cannot, the row stays and the screen says nothing was deleted.
- `/sync/conflicts`, `/sync/repair`, `/offline` and `/offline/attention` are ungated (feature 41
  FR-009). Each shows the signed-in person's rows of the current tenant and school only; the repair
  screen and "Needs attention" did not filter by school before.
- The queue publishes to memory only after the commit. The sync words are their own localisation
  set, generated by `tool/gen_l10n.sh`. FR-025 is not credited.

The decision record is in platform secure storage under `sync_conflict_decisions` (JSON, newest
last, 500 kept), read through `SyncConflictDecisionLog.read()`. Nothing reads it yet. The server
version is recorded as null: a conflicted row on this base carries none.

### Line limit

`scripts/code-quality-subgates.py flutter-god-files` counts every file under `apps/flutter/lib`,
`.arb` included, limit 200; it exempts `*.g.dart` and headed gen-l10n output in
`app_localizations_generated/l10n/`. It passes (817 files). `gen-l10n` ignores its flags while
`l10n.yaml` exists, so the tool generates each set from a staging folder.

### Evidence

| Item | Failing line before | After |
|---|---|---|
| way out of a conflict (production router) | `Expected: '/sync/conflicts' Actual: '/capability-unavailable'` | 12 pass |
| commit that throws | `Expected: Set:['own-failed'] Actual: Set:[]` | 4 pass |
| route admission | `Actual: '/capability-unavailable'` (+2 -7) | 9 pass |
| repair screen school | `Expected: not contains 'table_other-school'` | pass |
| attention school | `Actual: Set:['this-school', 'other-school', 'no-school']` | 2 pass |
| stale generated Dart (mutant) | `app_localizations_fr.dart is stale` | pass |

The attention filter was removed as a mutant: its test failed, then passed on restore. Final run of
the sync, attention, banner, localisation, capability and router tests: `+347: All tests passed!`;
`flutter analyze`: `No issues found!`.

## After review (same day)

- **Offline and an open editor.** The attendance screen's reload refetches from the server and skips
  its cache. With that class and day still open underneath, "Use the server version" cannot complete
  offline: it now says to close that screen, and then completes with no connection. So the action can
  read from the server through an editor, though it sends nothing itself.
- **Session fence.** `initCritical` marks it before the first frame and `authenticated` is published
  after all three fences, so "Needs attention" has no unscoped mode in the app. Tests that never start
  auth keep the legacy unfenced behaviour.
- **Copy.** The banner's Copy leaves out other schools' rows; a row with no school stays in, since no
  screen offers it.
- **`tool/gen_l10n.sh`** writes only into the checkout it lives in and refuses otherwise (4 tests).
- Final run: `+362: All tests passed!` before the guard; guard `+4`, freshness `+2`, analyze clean.
- More mutants, each failing one test and restored: the owner check after the editor reload, and the
  repair screen's school filter.

## Round 4: stacked on offline attention, and the school-less ruling

**Parts of this round were overturned in round 5.** The changes to the observation and transport writers and their
words are reverted. The source-reading censuses and the `INV-VERIFY-024-CLASS` markers named below are gone
(`reset_path_census_test.dart` with them). A catalogued online action with no school is no longer refused.

Merged `d1a109c550` as `46b527c007`, no conflict. Both `/offline` cases then failed for want of a fixture, not a
behaviour: the stacked section reads the database and states the replay rule a second time (`05ddce6f98`).

**Clause first:** feature 27 FR-005, "School binding (ruled 2026-12-23)"; feature 41 FR-009 names the extra pages.

**At the source** (`44e96ca8c6`). Every new record passes `boundAtCreation`, the one step under `enqueue`,
`enqueueBatch` and `enqueueClaimed`: it stamps the signed-in school on the person's own record, or refuses it and
stores nothing. A census test fails if anything else appends to the queue. An unpublished fence, reached only by
tests, leaves a record as it is.

**Words after a failed send.** This release replays nothing, so incident, observation, transport and upload no
longer say a later send will happen, and the record is read as held at once. The offline upload message is left:
only an admitted release reaches it. So are clinic, attendance, grades and rounds, whose offline paths are refused
unless admitted, and the indicator's general offline line.

**Records already there** (`ceea8056e5`). `isUnmatchedRow`: the signed-in person and tenant, no school, not
committed. "Needs attention" lists them apart with Copy and a warned one-row delete, recorded as
`delete_unmatched`; `/offline`, `/sync/repair` and `/sync/conflicts` say how many there are and open that list; the
banner already counted them. They are no longer counted as "another school".

**Links.** `/offline/support` and the five side-state pages are admitted by exact name: local text, no call on
entry. A conflict row no longer links to the versioned screen unless the release resolves conflicts.
`custody_links_test.dart` taps every control on the custody screens.

### Changed expectations (old, new, why)

| Test | Old | New | Why |
|---|---|---|---|
| `held_and_unbound_records_test`, school-less case | counted and shown in neither | counted in neither; listed apart | ruling |
| `attention_school_scope_test`, first case | a school-less row is not listed | listed apart | ruling |
| `attention_school_scope_test`, no-school session | shown nothing | no school work; its school-less row apart | ruling |
| `sync_routes_admission_test`, ungated list | support and side states refused | admitted | ruling on the dead links |
| `sync_routes_admission_test`, listing screens | school-less rows nowhere | on "Needs attention" only | ruling |
| `/sync/repair` "not from your current school" | included school-less rows | other schools only | they match no school |

Fixtures, with no expectation changed: hosts now write legacy rows past the queue, the indicator test publishes the
school as sign-in does, and the two `/offline` cases supply a database and the replay rule.

Mutants, each caught and restored: the banner not counting school-less rows, another person's rows listed, and the
delete ignoring a change of person.

**A gate I had not run.** The source-proof ratchet (`check-cross-surface-source-proofs.mjs`) counted four of my test
files, three from earlier rounds, as new source-only debt. Each sweeps an enumerated set, so each now carries the
documented `INV-VERIFY-024-CLASS` marker and the enumeration names the gate recognises. It passes with the three
pre-existing integration files only.

**The school-less delete** (`3068a5f5fd`). It first removed by id alone, which the census of deletion paths could not
see. It now removes a failed or conflicted row by the queue's owner-scoped calls, and the census names it as the second
caller: "one way to delete failed work" is now two, the reset path and this confirmed one-row delete, which by ruling
asks no reset policy and posts no server advisory. A conflicted school-less row reloads open editors first.

**Other durable stores.** `offline_intents`: `IntentPartition.tryCreate` returns null for an empty school and
`IntentAuthor.author` refuses it. Placement drafts: no `PlacementLogOwner` without a school
(`placement_log_providers.dart`), and the flag is off. `operation_outbox`: the school comes from the admitted
envelope's partition (`outbox_providers.dart`, `typed_outbox_author.dart`), which does not itself refuse an empty one;
this release admits no envelope. The background isolate publishes no session fence and only replays; it creates no
record.

**Run.** Whole suite once: 5,073 passed, 2 failed, both `feature_42_credentials_test.dart` fixtures that queued a
record with no school after signing out; fixed, then the sync, attention, credentials and localisation tests: `+261`,
analyze clean. The whole suite was not run again after the delete change.

## Round 5: an online action does not depend on keeping its record

The school stamp had made a signed-in person with no school unable to report an incident or upload a file online. The
rule, as corrected by the CTO: an operation **in** the native catalogue whose record cannot be bound to a school is
still sent, with no journal entry; a failed send queues nothing and says "Could not be sent. Nothing was saved on this
device." (`syncNotSentNothingSaved`). The catalogue and the intent gate are admission controls (the native execution
policy, `INV-SEC-257`), so an operation outside the catalogue stays refused. `sendsWithoutJournal` states it once.
A server's decided refusal keeps its own words and the staged upload copy is removed.

`online_writers_test.dart` runs incident and upload over the production queue and store with only the network
substituted (with a school: journals then sends; without: sends, journals nothing; failed: empty and the true words),
and holds transport capture and observation to "refused before sending" with and without a school.

A first reading (`7ee9a91c3e`) also sent transport captures and observations. `8cdb247e1a` takes that back: their
writers, screens, words and tests are byte-identical to `dev` again, which also undoes round 4's wording change to
them. Those words ("will be sent", "we will confirm") are unreachable in this release.

**No source-proof marker** (`8069182cd0`, then the 05:45 order). The delegate check pumps both real app roots. The
freshness test runs `gen_l10n.sh --check` and proves it fails on a stale file. The two censuses are removed and their
claims dropped: nothing now fails when a second caller of the queue delete, or a second appender, is added. **This
drops the brief's AC5.** Semgrep rules written for them in `8069182cd0` are taken out again. Explicit exemptions are
back to 26.

**Narrowed to the ruling.** `sendsWithoutJournal` first held for any record the queue would refuse, so another
person's session or a restoring one skipped the queue and sent (4 failing cases). It now holds only for the signed-in
person's own record when the session has no school.

**The school-less row on the production store.** A waiting catalogued record with no school, written past the queue
into `driftSyncQueue`, is held, listed, counted, copied, deleted after the warning, and absent when the queue is
reopened on the same database (mutant: a delete that removes nothing fails it).

The school-less delete takes failed and conflicted rows out by the owner-scoped removals; a quarantined or not yet
held row, which has none, goes by `markCompleted` after the owner is matched.

**Runs.** Whole suite on `8069182cd0`: `12:02 +5078: All tests passed!`. Changes after it: the "Retrying safely"
wording on an unkept upload and the narrowing above, each with a failing test first, and the production-store case.

**Filed by the CTO as a spec question, not touched.** Messaging enqueues through the offline gate before it sends, so
no message can be sent even online (probed over the real queue: the repository's send is never called and the call
throws `OfflineQueueRefused`). A round save, and a grade edit of a row the server already has, author a typed
intent first; the intent gate is off by default and nothing under `lib` overrides it, so both are refused online.

## Left open

- "Could not be sent" covers timeouts and 5xx answers too, where the server may already have the request. An incident
  keeps its id across a retry from the same form; an upload retried is a second file.
- The staging area has no orphan sweep: an unkept upload killed mid-send leaves its staged copy on the device.
- The localised "nothing was saved" line on the image picker has no widget test, nor has a server refusal of an unkept
  upload or an account change during one.
- The upload's rate-limit message and write have no test.
- Test hosts outside this lane lack `SyncLocalizations.delegate` and rely on the English fallback.
- The support page's "Copy details" covers the school's work only; school-less rows are copied one by one.
- Under the release policy a failed change of this school can be seen and retried, not deleted.
- `core/debug/sync_debug_overlay.dart` clears the whole queue in debug builds.
- Six locales carry the English text of the 31 sync keys.
- The conflict sheet's older words are still hard-coded English.

## Limits

- Host tests only. No device, emulator or signed build: device behaviour is not proved.
- The release policy stays deny-all (`BP_NATIVE_SYNC_REPAIR_PROFILE` unset).
