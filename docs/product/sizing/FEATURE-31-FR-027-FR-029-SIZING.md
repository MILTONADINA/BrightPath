# Feature 31 FR-027 / FR-029 sizing (phase 1, no product code)

Base: dev `a764672677`. Rows: `BP-MESSAGE-DIRECT-001` (FR-027) and
`BP-MESSAGE-GROUP-001` (FR-029) in `features/feature-31-record-boundaries.md`.
Estimates are builder-hours for one local worker plus review; they are sizing,
not commitments. Nothing here claims a row is proven or enabled.

## 1. Verdict: what the release profile needs

- OWNER-COMMS-001 (`docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`
  line 480-484, DECIDED): `BP-MESSAGE-DIRECT/GROUP/CLASS-001` stay off in
  FIRST_SCHOOL_PORTAL_V1 and "are absent from the build (not merely denied)".
  The first school has no learner or guardian logins
  (`features/feature-31-record-boundaries.md` line 154), so messages are
  disabled. `FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_V2.md` line 103 puts every
  `BP-MESSAGE-*` row "disabled, and outside the subject". Feature 9 O-09-1
  (line 391) says the same for the communication surface.
- The release catalogue (`backend/src/release-catalogue/release-catalogue.entries.ts`)
  has no entry for `POST /messages/direct`, `/group`, `/class` or the prototype
  `src/messages` routes; its only message-adjacent entry is
  `communication.dispatch.accept` (line 527), which stays disabled. Under the
  ADR-007 exclusion helper (`adr007-release-exclusion.helper.ts:26`) an
  uncatalogued handler is removed from a profile build.
- Portal: `/parent/messages` is `ABSENT` (`apps/portal/src/routes/release-profile-routes.ts:55`);
  `/teacher/messages` is routed (`teacher.routes.tsx:70`) and is not listed as
  admitted. Flutter has `apps/flutter/lib/features/messaging` but the native
  release profile is disabled.

Therefore, for V1 the correct and sufficient target for both rows is
"disabled in V1 with the deny path proven" (refusal plus guards). "Built and
enabled" needs a later profile (signed catalogue entries, an OWNER-GRANT-001
send grant, an audience/consent/moderation/role matrix per OWNER-COMMS-001) and
is not a V1 requirement. The rows cannot reach PROVEN by the build path
without that profile revision; what can be proven now is the deny path and the
guard set, which is what PR #901 and the existing specs record.

## 2. What exists on dev

Two code paths exist:

A. Record-boundary audience path (`backend/src/record-boundaries/messages/`),
the feature 31 path. Routes `POST /messages/direct|group|class`
(`record-boundaries-messages-send.controller.ts`), DTOs in `dto/`, migration
`supabase/migrations/20261110124521_31_record_boundary_records.sql`
(`message_audience_snapshots`, `message_recipient_operations`), capability ids
`record-boundaries.message.{direct,group}.send` with empty grants
(`common/capabilities/record-boundaries.capabilities.ts:80-81`) and both in
`RECORD_BOUNDARY_PROFILE_DENIED` (same file, ~line 124-125). Direct is built
behind two flags: grant empty and `MESSAGE_BLOCKING_RULES_DEFINED = false`
(`record-boundaries-message-direct.service.ts:40`). Group is a pure refusal
(`record-boundaries-message-group.service.ts:21-37`). Specs:
`message-audience.row-proof-w15-31.spec.ts` (the canonical NOT_PROVEN deny-path
proof), `FR-027.direct-message.spec.ts`, `FR-029.group-message.spec.ts`,
`record-boundaries-message-send.services.spec.ts`.

B. Prototype conversation path (`backend/src/messages/`), `@SkipRoles()`
(`messages.controller.ts:47`, `messages-conversations.controller.ts:48`), over
`conversations` / `conversation_participants` / `conversation_messages`
(`backend/prisma/schema.prisma:2316-2359`). Specs
`FR-027.BP-MESSAGE-DIRECT-001.spec.ts` (8 tests),
`FR-029.BP-MESSAGE-GROUP-001.spec.ts` (7 tests), `FR-028.*.spec.ts`. These are
mocked-Prisma unit tests, titled NOT_PROVEN. PR #901 (docs only, +26 lines in
feature-31) records a break-and-restore mutation run for these guards on dev
`0a749d975` and keeps both rows open. PR #884 (feature 9) covers FR-023 worker
death on real PostgreSQL and the FR-022/FR-024 sweep; it does not touch
FR-027/029 but its FR-024 finding (role-label-keyed authority) applies to
path B.

Blocking: feature 9 FR-001 / US-09.1 defines blocking and `comm_user_blocks`
(`supabase/migrations/20261110124236_comm_user_blocks.sql`) exists with
`resolveBlockSuppression` (`backend/src/communication/user-block-rules.helper.ts:60`).
Path B uses it; path A does not. The path-A comment "neither the feature spec
nor BLUEPRINT 17.7 defines who may block whom" (direct service lines 33-39) is
stale against feature 9 FR-001 and needs a reconcile, not a new decision (see
section 6).

## 3. FR-027 clause table

| Clause | Status | Evidence / gap |
|---|---|---|
| Audience server-derived, two-party | ENFORCED on A (flag-off) and B | A: `currentRecipients` direct branch `message-audience-revalidate.helper.ts:46-53` plus school-role filter `:60-80`; DTO carries one `recipient_user_id`, purpose server-set (`record-boundaries-messages.constants.ts` MESSAGE_PURPOSE). B: relationship check `conversation-send-policy.service.ts:127-147`. |
| Purpose server-derived | ENFORCED on A | `MESSAGE_PURPOSE.DIRECT` (`direct.service.ts:117`); caller supplies none. B has no purpose concept (PARTLY). |
| Unrelated relationship | ENFORCED | A `direct.service.ts:97-102` (not-found, no oracle); B `send-policy.service.ts:142-146`. A is deny-by-default; B is not release-gated (`@SkipRoles`). |
| Blocked participant | PARTLY | B enforced by suppression (`messages-send-suppression.helper.ts:13-32`, spec `messages-block-suppression.spec.ts`). A refuses everything via the stale flag (`direct.service.ts:62-67`) and never reads `comm_user_blocks`. |
| Revoked participant | PARTLY | Effect/read revalidation on A (`revalidate.helper.ts:29-57`) and B reload (`conversation-relationship-current.helper.ts`, FR-028 specs). A has no read-side proof for direct; B history is bounded by relationship only. |
| Duplicate / lost send | PARTLY | A: durable intent id + digest replay (`acceptOrReplay`, `direct.service.ts:88-91`, snapshot unique intent). B: `clientMessageId` partial unique index + P2002 resolve (`messages-send.service.ts:41-67, 131-158`). Neither has a real-PostgreSQL race test; mocked only. |
| Unsafe content | ENFORCED on A and B | Sanitizer `messages-send.service.ts:82`; A is sanitized in `insertSnapshot` (`message-audience-snapshot.helper.ts:98`, `sanitizeStoredRichContent`); correction of the first draft of this sizing, which said MISSING. Phase 2 added the proof test. |
| Attachment failure | PARTLY | A: accepted object ids only (`assertAcceptedAttachments`, `direct.service.ts:103-109`, lifecycle spec). B: URL attachments refused, confirmed file check (`messages-attachment.helper.ts`). Failure-then-no-fabricated-delivery on A not tested for direct. |
| Not fabricate delivery | PARTLY | A has separate recipient operation states; no provider wired (channel `in_app` only, constants line 11), so no delivery is claimed. B notifies after commit and swallows errors (`messages-send.service.ts:165-173`). |
| Grant / profile admission | ENFORCED (deny) | Empty grant + profile-denied set; `message-audience.row-proof-w15-31.spec.ts:48-77`. |

## 4. FR-029 clause table

| Clause | Status | Evidence / gap |
|---|---|---|
| Explicitly managed group | MISSING on A; PARTLY on B | A: no group table, service is a pure refusal (`group.service.ts:21-37`). B: `conversations.type='group'` with admin-only membership change (`conversation-participants.service.ts:118-149`) but no school id on `conversations` (`schema.prisma:2340-2358`). |
| Membership at send time | ENFORCED on B | `verifyParticipant` (`messages-send.service.ts:35-39`) and active filter `left_at: null` (`messages-participant-read.helper.ts:21`); spec FR-029 "left member cannot send". A: MISSING. |
| Membership at read time | PARTLY | B read excludes `left_at` rows (`messages-read.service.ts:68`) and applies visibility (`message-visibility.helper.ts:146`); no real-DB test. A: MISSING (`revalidate.helper.ts:55`). |
| Membership at effect (dispatch) time | PARTLY | B notify re-reads active participants after commit (`messages-send-suppression.helper.ts:47-54`). A: `currentRecipients` returns an empty set for groups (`revalidate.helper.ts:55-56`); no snapshot-vs-current logic. |
| Participant changes | PARTLY | B add/remove with soft leave and rejoin (`participants.service.ts:54-79, 100-108`). No change history/audit record; no versioned membership. |
| History visibility (new/removed member) | MISSING (undecided rule) | `joined_at`/`left_at` exist but no read predicate bounds history by them; the rule (new member sees prior? removed keeps?) is undecided. |
| Concurrent send and removal | MISSING | Send checks membership then inserts in separate steps (`messages-send.service.ts:35-39` vs `:93`); no lock or serializable guard tying the two. Direct pair has an advisory lock (`conversation-write-concurrency.helper.ts:66-74`); groups do not. |
| School/tenant scoped | PARTLY | Tenant: filter on caller list (`participant-tenant-filter.ts`, spec). School: no `organization_id` on conversations; send capability is tenant-wide (`conversation-send-policy.service.ts:167-170`). Leaf-school scope MISSING (ADR-006). |
| Caller-list cannot expand audience | PARTLY | B drops foreign-tenant ids and requires school relationship on add (`participants.service.ts:41-53`, `send-policy.service.ts:127-147`). A: MISSING. |
| Blocking applies | PARTLY | B suppresses per recipient (shared group proceeds). A: MISSING. |
| Crash rules | MISSING on group | A has durable snapshot/outbox pattern for class only. B has no outbox; notify is best effort. |

## 5. Remaining work (for the clauses above)

Two scopes per row. "Deny-proof" (V1 target) is separate from "build".

### FR-027

| Item | Change | Migration? | New endpoint? | Hours | Risk |
|---|---|---|---|---|---|
| D1 Deny-path proof | One row-proof spec set: route-level 403 for every role, profile build excludes `/messages/direct` (catalogue-absence test via ADR-007 exclusion helper), guards mutation-proved on a real run; retitle off NOT_PROVEN only when all clauses the row text names are covered by counted tests | No | No | 6-8 | Low. Row text clauses beyond deny stay unproven, so the row may stay NOT_PROVEN by the row-proof counter rules. |
| D2 Reconcile stale blocking flag | Replace `MESSAGE_BLOCKING_RULES_DEFINED=false` with a read of `comm_user_blocks` via `resolveBlockSuppression`; refuse a blocked recipient with a non-naming code | No | No | 5-7 | Low; moves A off a flag, still behind empty grant. |
| D3 Sanitizer on A | Already enforced in `insertSnapshot` (first draft was wrong); test only | No | No | 1 | Low |
| D4 Real-DB race test | Postgres integration spec for A: duplicate intent, lost response, concurrent replays (pattern of PR #884 worker-death spec, gate [17]) | No | No | 8-12 | Medium: CI gate wiring and flake risk |
| D5 Attachment failure test | A: failed accept leaves no snapshot and no recipient operation | No | No | 3-4 | Low |
| D6 Read/revoked history on A | Read service filters via `currentRecipients`; test revoked/blocked reload returns nothing and no count | No | No (read routes exist) | 6-8 | Medium |
| D7 Unify or retire path B | Decide that `/messages` prototype (`@SkipRoles`) is excluded from V1 build and add the exclusion proof; if enabled later, replace `@SkipRoles` with capability grants (FR-024 / OWNER-COMMS-001 says this is a defect to fix) | No | No | 4-6 for the exclusion proof; 12-16 to rewire authority | Medium: touches a live prototype surface and the catalogue |

FR-027 total: deny-path proof D1+D2+D3+D5 about 16-22 h; add D4 and D6 for
"clause-complete behind the deny" about 30-42 h; "built and enabled" adds: a
signed catalogue entry per operation (new ADR-007 entries, owner-signed
profile), OWNER-GRANT-001 send grant decision, portal/Flutter compose screens,
consent/moderation matrix, about 60-90 h more and requires a signed profile.

### FR-029

| Item | Change | Migration? | New endpoint? | Hours | Risk |
|---|---|---|---|---|---|
| G1 Deny-path proof | Same as D1 for `/messages/group` (pure refusal already; add route 403 for all roles, catalogue absence, no read/write) | No | No | 4-6 | Low |
| G2 Decide group rules | Group manager, new-member history visibility, removed-member history, one-school-per-group (ADR-006), blocking in group: needs a written rule. Not found in spec/BLUEPRINT/ADR (sections 5 and 17.7 undefined per service comments). | No | No | 4-6 to draft; owner decision | Owner-decision dependency |
| G3 Group model | `message_groups`, `message_group_members` (valid_from/valid_to, role, `organization_id`, `tenant_id`, RLS, tenant+school FK), membership history/audit rows | Yes (new, RLS, rollback note) | Group create/manage/list (3-4 routes) | 24-32 | High: schema + RLS + ADR-006 scope; needs rls-migration-reviewer |
| G4 Send/read/effect-time membership | `currentRecipients` group branch from membership table; send inside SERIALIZABLE with membership lock; effect revalidation | No (uses G3) | No | 14-20 | High: concurrency; real-DB race tests required |
| G5 History visibility | Read predicate bounded by member intervals per G2 | No | No | 8-12 | Medium |
| G6 Concurrent send/removal | Lock or serializable guard tying membership removal and send; Postgres integration test | No | No | 10-14 | High |
| G7 Blocking, caller-list, crash | Apply D2/D3 equivalents; durable snapshot + recipient operations reuse from class (`message-audience-snapshot.helper.ts`) | No | No | 10-14 | Medium |
| G8 Surface | Portal group UI and Flutter screens | No | No | 40-60 | Cross-surface; only after an enabling profile |

FR-029 total: deny-path proof G1 about 4-6 h (plus G2 owner decision to
document the undecided rules); "built behind the deny" G2-G7 about 70-100 h;
with surfaces and signed profile add 40-60 h more.

## 6. Recommended order

1. FR-027 D1, D2, D3, D5 (deny-path proof; D2 clears a stale flag using feature 9
   FR-001, no owner question needed). About 16-22 h.
2. FR-029 G1 (deny-path proof) about 4-6 h, shares fixtures with D1.
3. FR-027 D4, D6, D7-exclusion proof if the owner wants clause-complete
   evidence behind the deny.
4. G2 then G3-G7 only if/when a profile enables group messaging.

Neither row should be marked PROVEN on the deny path alone; the honest outcome
of steps 1-2 is a row evidenced as "disabled in V1, refusal and guards proved",
with the row text beyond refusal still open unless a counted test covers each
named clause.

## 7. Owner decisions needed

- None for the V1 deny-path proof: OWNER-COMMS-001 already decides "off, absent
  from the build".
- For any enabling profile (not V1): group manager, history visibility for
  added/removed members, one-school scope for groups. No spec, BLUEPRINT or ADR
  answer was found (the services say so explicitly), so these are real owner
  decisions, but only when a later profile enables group messaging.
- Not an owner decision: blocking rules for direct messages. Feature 9 FR-001
  and `comm_user_blocks` define them; the `MESSAGE_BLOCKING_RULES_DEFINED`
  comment is stale and should be reconciled (D2).
