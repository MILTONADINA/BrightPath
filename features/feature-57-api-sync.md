# Feature: API Sync: Offline Preload, Intent, Send, Pull, Conflict and Repair

**Feature ID:** 57
**BrightPath feature:** BPB-API-SYNC
**Branch pattern:** `feature/57-api-sync`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Define the server contract for offline-capable journeys - preload a named dataset, retain one typed intent, send it exactly once, pull bounded cursor pages, resolve declared conflicts and repair local state - so no generic table envelope, timestamp win or reachable Wi-Fi ever erases, duplicates or misreports a user's work.
**Graph tasks:** PRODUCT-D1-BPB-API-SYNC (spec) · PRODUCT-D2..D5-BPB-API-SYNC (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): no cross-feature edge; always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): [Feature 56 — Durable Idempotency and Replay](feature-56-api-replay.md) (reservation and `INDETERMINATE` semantics every send relies on); [Feature 53 — API DTO Strictness](feature-53-api-dto-errors.md) (strict DTO and error envelope); [Feature 51 — API Authority](feature-51-api-authority.md) (principal, tenant and school scope in the replay tuple); the LB-09 operation catalogue (ADR-007); this feature feeds [Feature 25](feature-25-native-offline-journeys.md), [Feature 27](feature-27-offline-boundaries.md), [Feature 28](feature-28-offline-recovery.md) and [Feature 58](feature-58-asset-stock-journeys.md)
**Related:** PRODUCT_SPEC offline rows `BP-OFFLINE-PRELOAD/INTENT/PULL/SEND/CONFLICT/REPAIR-001` and the control rows `BP-OFFLINE-APPROVAL-DRAFT/DOCUMENT-CUSTODY/FOREGROUND-RECOVERY/JOURNEY-ADMISSION/STATUS-UX/STORAGE-ARCHITECTURE/UNSUPPORTED-TRANSPORT/VERIFICATION-001`, with Blueprint-derived acceptance BP-BLUEPRINT-0018, 0069, 0070, 0185, 0303, 0308, 0310-0315, 0318, 0320, 0322, 0406-0408, 0483, 0484, 0623, 0673, 0674; BLUEPRINT.md 11.1 offline chapters; `API_DESIGN_SPEC.md` section 4 (sync protocol); `INV-AUTHZ-004`; CLAUDE.md rule 6; ADR-005/007; owner decisions LB-18, OWNER-API-001, OWNER-UX-001; `FIRST_SCHOOL_PORTAL_V1.md` section 6 (online-only)

---

## User Stories

### US-57.1: Preload one named, authorized dataset
**As a** native app user preparing for a low-connectivity day (teacher, storekeeper, guard)  
**I want to** download a named dataset version within profile limits and see exactly how fresh, complete and revocable it is  
**So that** a partial, expired or revoked dataset is labelled unavailable or stale and never shown as complete or current, and an unadmitted journey cannot preload at all

**Priority:** P1  
**Independent test:** Request a preload with a revoked scope, a cursor gap and an expired lease: each dataset is marked unavailable/stale with its reason; a route with no admitted journey contract cannot queue  
**Acceptance scenarios:** see ### US-57.1 under Acceptance Criteria  
**Requirements:** BP-OFFLINE-PRELOAD-001, BP-OFFLINE-DOCUMENT-CUSTODY-001, BP-OFFLINE-JOURNEY-ADMISSION-001

### US-57.2: Retain one supported authored mutation as a typed intent
**As a** native app user authoring offline work  
**I want to** have my work saved atomically as one intent with a stable identity before the UI calls it queued, and have anything unsupported refused up front  
**So that** process death, storage pressure, duplicate taps, migration and key failure never lose or duplicate an intent, and no arbitrary table or credential is ever stored

**Priority:** P1  
**Independent test:** Kill the app after local save and restart: one visible intent remains; try to queue an arbitrary table name or credential: refused before any "saved" UI  
**Acceptance scenarios:** see ### US-57.2 under Acceptance Criteria  
**Requirements:** BP-OFFLINE-INTENT-001, BP-OFFLINE-STORAGE-ARCHITECTURE-001

### US-57.3: Send each intent exactly once and reconcile the unknown
**As a** sync engine and the user watching its status  
**I want to** dispatch each intent under its bound idempotency key with dependency order and per-type retry policy, and reconcile lost responses by status rather than by retrying blind  
**So that** crashes, lost responses, authorization changes and partial effects never create a second intent or effect or discard an indeterminate one

**Priority:** P1  
**Independent test:** Send a batch of committed, conflicting, unauthorized and unsupported-version items, drop the response, retry with new request ids: each item gets its own typed result and one effect exists per intent  
**Acceptance scenarios:** see ### US-57.3 under Acceptance Criteria  
**Requirements:** BP-OFFLINE-SEND-001, BP-OFFLINE-FOREGROUND-RECOVERY-001

### US-57.4: Pull bounded cursor pages and checkpoint only after commit
**As a** sync engine  
**I want to** apply authorized cursor pages (including tombstones) and advance the checkpoint only after local commit, with tamper, gap and partition protection  
**So that** a crash, a replayed cursor, a tenant switch or a retention gap can never skip data, cross partitions or reveal unauthorized tombstones

**Priority:** P1  
**Independent test:** Replay another school's cursor across a retention gap and kill the app mid-tombstone page: the cursor is denied, a bounded full resync is demanded, the old checkpoint survives and restart replays safely  
**Acceptance scenarios:** see ### US-57.4 under Acceptance Criteria  
**Requirements:** BP-OFFLINE-PULL-001

### US-57.5: Resolve declared conflicts without erasing evidence
**As a** user and moderator resolving a conflict  
**I want to** see both authored and server versions with an explicit conflict, resolve it under current authority, and never let a timestamp or "server wins" erase work or auto-commit a high-impact proposal  
**So that** noncommutative edits, changed assignments and stale approval proposals stay visible and decidable

**Priority:** P1  
**Independent test:** Edit one aggregate on two devices: both versions are retained as a conflict; an offline approval proposal against changed policy cannot auto-commit on reconnect  
**Acceptance scenarios:** see ### US-57.5 under Acceptance Criteria  
**Requirements:** BP-OFFLINE-CONFLICT-001, BP-OFFLINE-APPROVAL-DRAFT-001

### US-57.6: Repair local state and show honest sync status
**As a** user whose device store is damaged or whose network is unreliable  
**I want to** diagnose and perform an authorized local repair or reset with an export or quarantine warning, and see a status that never says "synchronized" while the server is unreachable or a conflict is open  
**So that** corruption, key loss, migration failure, logout and custody changes disclose the recovery point and never purge or send another principal's data

**Priority:** P1  
**Independent test:** Corrupt the store, lose the key and log out with an unsynced intent: the user is told what is unsynced and the RPO, no foreign data is purged or sent; Wi-Fi up with NestJS unreachable shows "not synchronized"  
**Acceptance scenarios:** see ### US-57.6 under Acceptance Criteria  
**Requirements:** BP-OFFLINE-REPAIR-001, BP-OFFLINE-STATUS-UX-001

### US-57.7: Unproven transports stay off and the whole chain is verified
**As a** release reviewer and QA  
**I want to** keep peer-to-peer sync, predictive private caching, guaranteed background delivery and recovery of lost device bytes unavailable, and verify restart, revocation, corruption and loss boundaries with real mutations  
**So that** installability or a local cache can never become a promise the platform cannot keep, and a green offline claim is backed by failing mutants

**Priority:** P1  
**Independent test:** Mutate the timestamp cursor, drop a partition, switch to discard-on-conflict and duplicate an operation id: each mutant fails the matrix; no peer sync or lost-byte recovery is exposed  
**Acceptance scenarios:** see ### US-57.7 under Acceptance Criteria  
**Requirements:** BP-OFFLINE-UNSUPPORTED-TRANSPORT-001, BP-OFFLINE-VERIFICATION-001

---

## Requirements

### Functional Requirements

- **FR-001** (BP-OFFLINE-PRELOAD-001): A preload MUST name one authorized dataset and version within profile limits (rows, bytes, age) and return a descriptor with schema version, source version, observation instant, completeness, page count, expiry, capacity and revocation policy; first-run offline, revoked or narrowed scope, a partial page, a cursor gap, expiry or capacity pressure MUST label the dataset `UNAVAILABLE` or `STALE`, never complete or current.
- **FR-002** (BP-OFFLINE-PRELOAD-001): A preload or queue MUST NOT activate when the journey descriptor lacks a schema, queue bound, revocation policy or reset behaviour; a compatible complete descriptor MUST display its freshness and device-loss boundary.
- **FR-003** (BP-OFFLINE-PRELOAD-001): A known relationship revocation or an expired signed authorization lease MUST lock cached content immediately on the next authenticated observation; a restart or a stale wall clock MUST NOT prolong the admitted lease (server-issued lease with monotonic expiry), and tenant/school/profile switches MUST NOT reveal a prior principal's partition.
- **FR-004** (BP-OFFLINE-PRELOAD-001): Service-worker or app caches MUST NOT hold a signed private URL or a generic queued mutation; PWA policy checks MUST fail such a design and logout or tenant switch MUST lock or purge approved projections.
- **FR-005** (BP-OFFLINE-DOCUMENT-CUSTODY-001): A retained encrypted report MUST display its as-of identity and MUST lock or purge at its defined expiry or on revocation; offline viewing MUST NOT renew read authority or imply current data.
- **FR-006** (BP-OFFLINE-JOURNEY-ADMISSION-001): Each additional offline operation MUST have its own reviewed custody, conflict and recovery contract (a journey descriptor); adding a route or native command without it MUST NOT enable offline behaviour, and a PWA MAY remain unsupported for a native-only admitted operation.
- **FR-007** (BP-OFFLINE-INTENT-001): A supported authored mutation MUST be retained atomically with a stable `intent_id`, a `catalogue_operation_id`, its semantic request, scope and base/dependency versions before the UI says it is queued; process death, storage pressure, a duplicate gesture, schema migration and encryption/key failure MUST preserve exactly one visible intent or explicitly refuse before claiming save, and a transport `request_id` MUST NOT become the intent's identity.
- **FR-008** (BP-OFFLINE-INTENT-001): Only generated, allowlisted operation records MAY be queued: an arbitrary table name, action envelope, credential or unsupported payload MUST be refused before any "saved" UI; a generated command MUST keep the same intent, idempotency key, semantic digest, sequence and dependencies across restart. The current generic `POST /sync/:table` table envelope and the Flutter `SyncOperation(table, entityId, data)` shape MUST be replaced by per-operation endpoints and generated records.
- **FR-009** (BP-OFFLINE-INTENT-001): A local save MUST NOT display provider delivery, authenticated read or server commitment; after a custody change and restart the app MUST show the retained allowed intent or an explicit lock/purge recovery; a local message replay MUST yield one accepted append or a visible rejection.
- **FR-010** (BP-OFFLINE-STORAGE-ARCHITECTURE-001): Offline storage MUST be structured, partitioned databases (native Drift/SQLite, PWA IndexedDB where the profile admits it) plus a public shell cache only; committed local intent MUST survive restart and the service worker MUST NEVER return a generic authenticated response from cache.
- **FR-011** (BP-OFFLINE-SEND-001): Dispatch MUST be keyed by the stable `intent_id` under its bound `idempotency_key` with dependency order and a catalogue-type-specific retry policy; crash before/after send, distinct retry `request_id` values, a lost response, dependency failure, authorization change and an indeterminate partial effect graph MUST NOT create a semantically new intent or an extra effect node, change the server-issued set, or discard the intent as success.
- **FR-012** (BP-OFFLINE-SEND-001): A batch MUST return a typed result per item (`COMMITTED`, `REJECTED`, `PENDING`, `CONFLICTED`, `INDETERMINATE`, `UNAUTHORIZED`, `UNSUPPORTED_VERSION`) and no provider credential MAY enter a durable payload; connection loss, a malformed proxy response and process death after a possible effect MUST retain the same indeterminate operation, resolvable only by authenticated status.
- **FR-013** (BP-OFFLINE-SEND-001): An intent captured before a role, profile or roster change MUST receive a typed changed-authority or conflict outcome before any effect (replay authorization tuple, `INV-AUTHZ-004`); with the interface online but the authenticated backend unreachable the intent MUST stay pending and the UI MUST say unavailable.
- **FR-014** (BP-OFFLINE-SEND-001): Authoring a log under an admitted queue/key/schema limit and killing before/after local commit and server acknowledgement MUST leave exactly one visible allowed intent (or a refusal before "saved"); duplicate or out-of-order sync MUST return the same version or an explicit conflict, never duplicate work evidence; a lost device before sync MUST be answered by the measured unsynced-data RPO.
- **FR-015** (BP-OFFLINE-FOREGROUND-RECOVERY-001): With background work disabled by battery or data saver and the process killed, foreground resume MUST still reconcile the queue on the named low-end network and device envelope; background execution MUST NOT be a correctness dependency.
- **FR-016** (BP-OFFLINE-PULL-001): A pull page MUST be bounded, authorized and ordered with a cursor bound to (principal, tenant, school, dataset, schema) and the checkpoint MUST advance only after local commit; tombstone, duplicate/order, crash, cursor tamper, retention gap, tenant switch and revocation MUST NOT advance beyond unapplied data or cross partitions.
- **FR-017** (BP-OFFLINE-PULL-001): A crash halfway through a tombstone page MUST leave the old durable cursor; equal timestamps MUST NOT lose changes or grant unauthorized tombstones; a cursor from another school or tenant MUST be denied and a retention gap MUST return an explicit bounded full-resync instruction (never silently missing tombstones); switching principal or school mid-pull MUST fence the old partition.
- **FR-018** (BP-OFFLINE-PULL-001): A cached timetable (or any cached projection) MUST display its observation time and stay inside its independently accepted custody/expiry boundary; authenticated observation of assignment revocation or expiry MUST trigger the approved lock/purge, and an offline client is not claimed to learn remote revocation instantly.
- **FR-019** (BP-OFFLINE-PULL-001): A replayed generic table mutation or another tenant's cursor combined with device loss MUST be denied for both invalid requests, and the physical-loss RPO MUST remain explicit.
- **FR-020** (BP-OFFLINE-CONFLICT-001): Conflicts MUST be domain-declared: no generic timestamp, server-wins or client-wins rule MAY erase evidence. In the native queue a queued change in conflict MUST stay in review unless a named person chose "keep mine" for it against one specific server version, and a newer server record MUST NOT be silently overwritten; a change to an attendance mark on a submitted, completed or approved register MUST stay in review until the server's correction path exists. The server upsert, which can still let a write without a base version win, MUST be replaced by per-operation conflict contracts; an explicitly proven commutative operation MAY merge by its contract.
  Changed 2026-12-23: the native queue's `lastWriteWins`, `serverWins` and `clientWins` modes were removed and this clause states the rule that replaced them, because "keep mine" sent a write without a base version, which could overwrite a newer record.
- **FR-021** (BP-OFFLINE-CONFLICT-001): Stale resolver authority, concurrent resolution and correction MUST produce one versioned result retaining both authored and server versions; a draft made offline against a changed server assignment or policy MUST retain both versions with an explicit conflict and no queued draft MAY publish a grade; a roster intent replayed after revocation, schema migration or reordered dependencies MUST reject or conflict explicitly while preserving allowed unsynced intent.
- **FR-022** (BP-OFFLINE-APPROVAL-DRAFT-001): An offline approval proposal MUST be retained as a draft only; against changed policy or state it MUST NOT auto-commit on reconnect, and no generic approval queue MAY bypass operation-specific authority and fresh-state review.
- **FR-023** (BP-OFFLINE-REPAIR-001): Corruption, migration failure, lost key, unsynced intent, logout and device custody changes MUST disclose the recovery point and MUST NOT purge or send another principal's data silently; an authorized local repair or reset MUST warn about unsynced data and offer export or quarantine where policy permits.
- **FR-024** (BP-OFFLINE-REPAIR-001): A 409, 401, timeout or exhausted retry budget MUST NOT delete an unresolved intent; it MUST become visible attention with preserved work and a safe typed next action; losing the device before sync or meeting key/schema corruption MUST state the measured unsynced-data RPO and give the approved lock/quarantine/repair path without claiming recovery of lost bytes or exposing a previous principal's partition.
- **FR-025** (BP-OFFLINE-STATUS-UX-001): The sync status MUST derive from authoritative reachability and queue state: Wi-Fi presence with NestJS unreachable MUST never show "synchronized"; one unresolved conflict MUST keep "all changes synced" false; a destructive reset MUST warn accessibly about unsynced data loss.
- **FR-026** (BP-OFFLINE-UNSUPPORTED-TRANSPORT-001): Neither installability nor local caching MAY expose peer-to-peer sync, predictive private caching, guaranteed background delivery or recovery of lost device bytes; any such claim in product text MUST be refused.
- **FR-027** (BP-OFFLINE-VERIFICATION-001): Offline verification MUST include real boundary mutations for timestamp cursors, missing partitions, discard-on-conflict and duplicate operation identity (each MUST fail the matrix) and controlled two-device and process-kill cases that preserve the declared RPO and recovery; the evidence matrix MUST separately exercise cursor tombstones and full resync, dependency order and long disconnect, capacity pressure, schema migration, corruption and clock skew, tenant switch, logout and role/profile change.
- **FR-028** (BP-OFFLINE-APPROVAL-DRAFT-001, BP-OFFLINE-CONFLICT-001, BP-OFFLINE-DOCUMENT-CUSTODY-001, BP-OFFLINE-FOREGROUND-RECOVERY-001, BP-OFFLINE-INTENT-001, BP-OFFLINE-JOURNEY-ADMISSION-001, BP-OFFLINE-PRELOAD-001, BP-OFFLINE-PULL-001, BP-OFFLINE-REPAIR-001, BP-OFFLINE-SEND-001, BP-OFFLINE-STATUS-UX-001, BP-OFFLINE-STORAGE-ARCHITECTURE-001, BP-OFFLINE-UNSUPPORTED-TRANSPORT-001, BP-OFFLINE-VERIFICATION-001): Every sync, preload, pull and conflict operation MUST predicate tenant, school leaf and resource explicitly because Prisma uses `service_role` and bypasses RLS; the principal and scope come from the verified session, never the body; DTOs are validated (strict, whitelisted) and `backend/openapi.json` plus both client projections are regenerated; lists are paginated (max 100) and effectful sends implement the durable idempotency contract.
- **FR-029** (BP-OFFLINE-APPROVAL-DRAFT-001, BP-OFFLINE-CONFLICT-001, BP-OFFLINE-DOCUMENT-CUSTODY-001, BP-OFFLINE-FOREGROUND-RECOVERY-001, BP-OFFLINE-INTENT-001, BP-OFFLINE-JOURNEY-ADMISSION-001, BP-OFFLINE-PRELOAD-001, BP-OFFLINE-PULL-001, BP-OFFLINE-REPAIR-001, BP-OFFLINE-SEND-001, BP-OFFLINE-STATUS-UX-001, BP-OFFLINE-STORAGE-ARCHITECTURE-001, BP-OFFLINE-UNSUPPORTED-TRANSPORT-001, BP-OFFLINE-VERIFICATION-001): The portal is online-only in `FIRST_SCHOOL_PORTAL_V1` (LB-18): the generic portal offline queue (`apps/portal/src/lib/offline/queue-manager.ts`, `useOffline.ts`, `offline-replay.ts`) and the stale service worker MUST be disabled and purged before activation, every `BP-OFFLINE-*` row is disabled, and the server MUST refuse offline operations that the signed profile does not list.
- **FR-030** (BP-OFFLINE-PULL-001, BP-OFFLINE-PRELOAD-001): A pulled or preloaded row MUST be stored only for an approved table, with only its approved columns, within approved row and byte bounds; with no approval nothing is stored and no pull is sent.
- **FR-031** (BP-OFFLINE-PULL-001, BP-OFFLINE-PRELOAD-001): An answer to a pull or preload MUST apply only to the copy it was requested from: when lost authority is observed, the partition is locked or another writer commits after the request was sent, the answer MUST write no row, store no descriptor and move no cursor. A revocation is final for that copy: no answer requested before it may write rows or clear the lock after it. A late preload returns the partition's lock reason (`SYNC.PRELOAD.SCOPE_REVOKED` when no lock is recorded any more), or `CURSOR_GAP` when only another writer changed the copy, and asks for no further page; a late pull reports the partition locked, or incomplete when only another writer changed the copy. A refusal is an answer too: a late full-resync demand is about the cursor of the copy that asked, so against a copy changed since it neither locks nor purges. Only lost authority applies however late and whatever the session is on now: a revocation names its copy, so that partition is locked, with or without anything stored, and a later reader of it finds the lock. The school is part of which copy it is: while a session is being re-established nothing is sent or written, and after a school change an answer asked under the old school writes nothing. What an answer says about access decides, not its status code: a locking code, a forbidding 403, or a dataset label reporting an ended lease or scope is lost authority. An expired or rejected sign-in (401, or a password or second-factor step still owed) is not: it locks and records nothing, the copy is read and written again by the next granted request after signing in, and so a 401 arriving after sign-out is dropped. A lock a run's own page puts on its copy (a stale dataset) does not end the run. Added 2026-12-23: an independent verifier found that a preload answer arriving after a revocation wrote rows and cleared the lock, and the rule that fixed it had no clause.
- **FR-032** (BP-OFFLINE-CONFLICT-001): A sync write of record content to an existing record without a base version MUST be refused with a stable conflict code, MUST give the authorized caller the server's current version of that record, and MUST leave the record unchanged; it never overwrites. The code is `SYNC.BASE_VERSION.REQUIRED` where `POST /sync/intents` finds the record by its record id, and `SYNC.CONFLICT` where the write reaches the record by its natural key or by any other sync write path; a refused batch item result (FR-012) carries the code and, where the refusal names a stored record, its `server_id` and `server_updated_at`. A base that is not the stored version of the record (unparseable, older or later) is no base version. No client intent flag (`_client_intent: overwrite` included) stands in for a base version. A create of a record that does not exist needs no base; a create-shaped replay whose content equals the stored record MAY answer with the stored version, and one whose content differs MUST be refused; a server-issued tombstone capability, which names one exact stored version, is the base version of the one revival it admits. PROVISIONAL: applying a retained conflict's authored version uses the server version that conflict retained as its base, so a record changed since is refused again. Every 409 `SYNC.CONFLICT` that `POST|PATCH /sync/record/:table[/:id]` answers for one of the record kinds `POST /sync/intents` accepts, and every such 409 on `DELETE /sync/record/:table/:id` for one of those kinds, MUST name the server conflict as `details.conflict_id` (the key `POST /sync/intents` answers with) beside the server's current version, and that id MUST reach the client on the wire; the conflict is stored once for one refused request against one server version, under the caller's tenant and the record's school (for a security round, the school of the round's officer), and a caller of another tenant or school can neither read nor resolve it. A sync delete of an existing record follows the update rule and proceeds only when the base it carries equals the exact stored version: without a base version, or with one that is not the stored version (older, later, unparseable, or an ISO 8601 week date that names no instant), it MUST be refused, MUST give the server's current version and MUST leave the record unchanged, on `DELETE /sync/record/:table/:id` and on a `POST /sync/intents` delete alike. Applying a retained delete conflict (`APPLY_AUTHORED` on `POST /sync/conflicts/:conflictId/resolution`) is such a delete, and its base is the server version that conflict retained: a record changed since, or a conflict that retains no server version, MUST be answered `SYNC.CONFLICT`, with the record unchanged and no resolution appended. The native app MUST send the base version stored with a generic record delete as `_base_updated_at` on that route, and MUST hold a refused delete as a conflict with its queued row kept. The stored grade's own authorization (the grant and the author or department narrowing of `PATCH /grades/:id`) MUST be decided before any answer about that grade, a soft-deleted or withdrawn one included: there the grant is read for the stored grade's assessment and only a role held in the stored grade's school counts, so a role label admits no other school. A grade's school is the one stored on the row, else that of its class section's class or programme. A caller it refuses gets that refusal with no field of the stored grade and no conflict id, and no conflict is stored, on `/sync/record` and on `POST /sync/intents` alike. Applying the authored version of a conflict that the write met by natural key (the id sent names no record) MUST write on the server record the conflict names, against the server version that conflict retained. A conflict answer (a refusal, its retained conflict, a conflict read or a resolution result) MUST carry the server record's content only to a caller whom the normal read of that record admits (for a grade the grade list read scope, `gradeReadScopeWhere`; for an attendance register the register read scope, `attendanceRecordReadWhere`); any other caller is answered the same conflict, its record id and server version time, with the content absent (`server_record` omitted, `server_version` null). A conflict read or resolution result MUST also carry the authored version's content only to such a caller: for any other, and where the conflict retains no server record to ask the read scope about, `authored_version` is an empty object (PROVISIONAL: the author of the conflict is not excepted). One helper builds every conflict answer's server record, for every syncable table: the content is what that table's normal read returns this caller for that row now, with the same route roles, predicate and projection (attendance register: `GET /attendance/records/:id`; grade: `GET /grades`), never a stored row or retained snapshot passed through (PROVISIONAL, owner question: current row, not the retained one, so a resolution result and each history entry show the row as it is now, after an applied resolution the applied row; the record id and server version time stay those of the conflict). A table whose normal read admits no caller through a sync conflict carries no content (`security_rounds`: no capability grant source is bound; `students`, `classes`: no sync operation). `GET /sync/conflicts/:table/:id` keeps its own gates in front of the same rule and answers a caller the normal read refuses with the record id and `updated_at` only. A census test MUST pin every route of every `SyncModule` controller and every product file that can reach a stored conflict (one naming a conflict model or the conflict refusal, and every file that imports such a file, module wiring files excepted): a new route, a new handler that answers stored conflict rows, or a controller outside `SyncModule` that reaches a conflict source fails it until it is classified. A `students` conflict answer carries the record id and version values only. PROVISIONAL (owner question): the helper applies the normal route's role, relationship and row rules but not that route's release admission. The normal grade list returns neither a soft-deleted grade nor the grade of a withdrawn learner, so no conflict answer carries the content of either. PROVISIONAL (owner question): the record id, version time, conflict id and revival token stay for a caller the stored grade's own authorization admits. PROVISIONAL (owner question): the `/sync/record` routes admit only a holder of the role rows `RolesGuard` reads; a holder of `access_grants` rows alone is refused.
- **FR-032** (BP-OFFLINE-DOCUMENT-CUSTODY-001): While no approved retention period and lawful basis exist for retained report snapshots, creating one MUST refuse with `RELEASE.OPERATION.DISABLED` (reason `COUNSEL_POLICY_REQUIRED`) before any write; existing snapshots keep their as-of, expiry and revocation behaviour, and none is extended, rewritten or purged. The creation route (`POST /sync/retained-reports`) answers this refusal while the school has no published rule (the addition below).
- **FR-032** (BP-OFFLINE-DOCUMENT-CUSTODY-001, addition; PROVISIONAL, BM-345): A school's retention rule is an append-only set of versions, each stating a period in whole days (1–30) and a lawful basis from a closed list with a short reason. Only a different person may publish the newest unchanged draft at the reviewed version. A published rule can be ended with a reason. `POST /sync/retained-reports` takes `finance.export`, the UUID of the caller's own currently readable export at the acting school, and an intent ID. As in FR-035, it requires both `reports.retained.read` and `finance.export.retrieve`. The server reads the live rule in the same transaction, sets the expiry from it and stores the rule version. With no live rule the creation refuses `RELEASE.OPERATION.DISABLED` (reason `COUNSEL_POLICY_REQUIRED`) before any write. No report is extended later; ending a rule stops new keeps and leaves existing reports to expire. PROVISIONAL: the two named school capabilities are `reports.retention.draft` and `reports.retention.publish`; either capability reads the rule; the end authority is the draft capability and names the version the person saw. Every act requires second factor at the resolved acting school. Writes recheck grants under the grant lock in the transaction before the first write. An intent can replay only for the same person, school, act and content, subject to current authorization and visibility. A school has at most one live rule.
- **FR-033** (BP-OFFLINE-INTENT-001, BP-OFFLINE-STORAGE-ARCHITECTURE-001): A queued operation record MUST NOT carry a signed file address anywhere in its payload: a value holding a signed-object path or a signature or access-token query parameter is refused before any read or write, so it is never stored for replay or in a conflict record. A plain address without such a credential is not refused by this rule.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-OFFLINE-APPROVAL-DRAFT-001`, `BP-OFFLINE-DOCUMENT-CUSTODY-001`, `BP-OFFLINE-FOREGROUND-RECOVERY-001`, `BP-OFFLINE-JOURNEY-ADMISSION-001`, `BP-OFFLINE-STATUS-UX-001`, `BP-OFFLINE-STORAGE-ARCHITECTURE-001`, `BP-OFFLINE-UNSUPPORTED-TRANSPORT-001`, `BP-OFFLINE-VERIFICATION-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-OFFLINE-CONFLICT-001`, `BP-OFFLINE-INTENT-001`, `BP-OFFLINE-PRELOAD-001`, `BP-OFFLINE-PULL-001`, `BP-OFFLINE-REPAIR-001`, `BP-OFFLINE-SEND-001` | ATOMIC_REQUIREMENT / PILOT_TEMPLATE_UNAPPROVED | 001..005, 007..013 | 006 |

---

### Register screen and stored attendance intents (P4-35)

PROVISIONAL (the owner may change each before main).

- Where the release profile admits `attendance_records.upsert`, the native register screen saves only through the typed intents: a new register as a mark, a register read from `GET /attendance/records` as a correction carrying that read's record id and version. Its marks come from that same read. Where the profile does not admit it (the shipped gate), the screen is unchanged and commits online through the configured session; no intent is stored.
- A stored intent is never sent by another route. While the server answers "not configured" the phone keeps it and the screen says "Saved on this phone. It will be sent later."
- A refused or conflicted intent keeps its marks on screen with its plain reason, and stays in the saved-work list. Once the server's register has moved on, the screen shows the server's marks beside the reason.
- While an intent is unsettled the register is read-only, so one class and day has at most one waiting intent. After a commit it stays read-only until the register is read again.
- A correction whose record id the phone does not hold is refused. The choices offered are present and absent only, because the school's policy cannot be read without a connection.

## Assumptions

- Offline is per journey and per surface; these rows do not make every operation queueable (PRODUCT_SPEC offline table preface). Native Flutter with Drift/SQLite is the primary offline surface; PWA offline is supplemental and profile-scoped.
- Client-side behaviours (encrypted local storage, restart recovery, UI status text, background-task fallbacks) are proven by native `DART-CASE`/`DEVICE-CASE` anchors in Features 25, 27 and 28; this feature proves the server half (descriptors, leases, typed results, cursors, conflict reads, refusal of generic envelopes). That cross-reference covers the six atomic rows; the client half of the control criteria `STATUS-UX`, `STORAGE-ARCHITECTURE`, `FOREGROUND-RECOVERY`, `DOCUMENT-CUSTODY` and `BP-BLUEPRINT-0674` has no owning feature yet (OPEN, open question 6). The graph write paths of this feature are backend-only.
- Durable idempotency, `INDETERMINATE` semantics and operation-specific replay are owned by [Feature 56](feature-56-api-replay.md); this feature uses them and adds the offline envelope.
- Offline is NOT enabled in `FIRST_SCHOOL_PORTAL_V1` (all six `BP-OFFLINE-*` atomic rows are in disabled list C); the contracts here are specified for later native profiles.
- No peer-to-peer sync, predictive caching or guaranteed background delivery is assumed; none is built.
- Device wall clocks are untrusted; server-issued monotonic leases and server receipt instants govern.

---

## Edge Cases

- Preload page 3 of 5 fails: the dataset is `PARTIAL` and unusable for operations that need the whole set; page 1-2 content is not offered as complete.
- The device clock is set back 30 days: a lease issued by the server still expires by its server-issued monotonic expiry observed at next contact; cached content older than the lease is locked.
- Two intents depend on each other and the first is rejected: the dependent intent becomes `BLOCKED` with the typed reason; it is never sent out of order.
- The same intent is sent from two devices of one user: one effect; the second returns the same result.
- A user logs out with unsynced intents on a shared device: intents stay in the user's encrypted partition; the next user cannot read, send or purge them.
- A schema migration fails midway: the old store is kept read-only and the user is offered export/quarantine; no intent is dropped.
- The retention window passes while the device is offline for a month: the pull answers explicit full-resync; local unsynced intents are preserved and re-based with conflict surfacing.
- Revocation of a staff assignment occurs while offline: the first authenticated observation locks cached content; queued intents get `UNAUTHORIZED` / changed-authority outcomes and are retained, not deleted.
- A batch of 100 intents with one unsupported version: the other 99 are processed; the one item gets `UNSUPPORTED_VERSION`.
- Proxy returns HTML (captive portal) with 200: treated as indeterminate unavailable, never as success.
- Storage is full during local save: the save is refused before the UI says queued.

---

## Success Criteria

- **SC-001**: All 52 acceptance-criterion entries have anchors for D1..D5 (260 anchor rows); every Gherkin scenario (38) passes in the canonical backend check, and the client halves are cross-referenced to Features 25/27/28.
- **SC-002**: After the change, no route of the sync or offline modules accepts a client-chosen table name: 0 occurrences of `ALLOWED_SYNC_TABLES`-style generic endpoints remain reachable in the active profile (route probe).
- **SC-003**: A replay of any send request (same intent, any number of distinct `request_id` values) leaves exactly one effect and an identical typed result.
- **SC-004**: A pull with a cursor from another tenant, school or dataset is denied in 100 percent of negative tests, and a retention gap always returns the full-resync instruction.
- **SC-005**: No test shows a conflict resolved by timestamp or server/client-wins that loses the authored version.
- **SC-006**: Mutation proofs fail for each of the four required mutants (timestamp cursor, missing partition, discard-on-conflict, duplicate operation identity).

---

## Data Ownership & Isolation

| Rule | Requirement |
|------|-------------|
| **Scope** | Tenant + school leaf + dataset/resource on every preload, pull, send and conflict read. The replay authorization tuple (principal, tenant, school, profile, assignment/relationship version, operation) is recorded on the intent and rechecked at send (`INV-AUTHZ-004`). |
| **Cursor binding** | A pull cursor is bound to (principal, tenant, school, dataset, schema version) and signed server-side; another partition's cursor is denied. |
| **Lease** | The signed authorization lease is server-issued, scoped to the partition and monotonic; revocation observed by the server ends it. |
| **Operation admission** | Only operations listed by the signed profile with a journey descriptor are accepted; staff-only today (`SYNC_WRITE_ROLES`, preload roles). Learners, guardians and parents never preload staff bundles. |
| **Conflict resolution** | Only an actor with the operation's resolver capability and a current assignment resolves a conflict; stale resolver authority is denied. |
| **Shared devices** | Each principal has its own encrypted partition; logout never exposes or purges another principal's partition. |
| **Direct object references** | Foreign tenant or school ids answer `404`; stale base versions answer typed conflict (`409`). |
| **Denial logging** | Operation id, denial class and hashed reference; no payloads or identifiers. |

---

## Key Entities

- **Journey descriptor**: per offline-capable operation: schema, queue bound, revocation policy, reset behaviour, freshness text, device-loss boundary.
- **Dataset descriptor / preload bundle**: named dataset version with observation instant, completeness, expiry, lease.
- **Authorization lease**: signed, server-issued, scoped, monotonic expiry.
- **Intent**: `intent_id`, `catalogue_operation_id`, semantic request, scope, base/dependency versions, device sequence, idempotency key.
- **Send result**: per-intent typed outcome with server version and effect reference.
- **Cursor page**: bounded page of changes and tombstones with a bound, signed cursor and retention window.
- **Conflict record**: authored version, server version, domain conflict class, resolver and resolution version.
- **Repair advisory**: server-side acknowledgement of a client repair/reset and its disclosed RPO.
- **Offline pack** (existing): `POST /sync/offline-pack` / `/lms/offline/packs` bundle metadata (legacy, to be reconciled to dataset descriptors).

---

## API Requirements

Existing routes (`backend/src/sync`, `backend/src/offline`): `POST /sync/:table` (legacy PWA table envelope), `POST|PATCH|DELETE /sync/record/:table[/:id]`, `POST /sync/offline-pack`, `GET /sync/conflicts/:table/:id`, `GET /offline/preload`, `GET|POST /lms/offline/packs`, `POST /lms/offline/packs/:id/download`, `POST /lms/pwa/install`. The table-envelope routes are replaced behind the profile gate by per-operation endpoints below; new operations are proposed (operation ids assigned by LB-09). Lists and pages `limit <= 100`; effectful sends require `Idempotency-Key` plus `intent_id`; dedicated throttle class for sync (shared-NAT school budgets from LB-34).

| Method | Path | Purpose | Key errors |
|--------|------|---------|-----------|
| `GET` | `/sync/journeys/:journeyId/descriptor` | journey descriptor (schema, bounds, revocation, reset, freshness) | `404` unadmitted journey, `403` |
| `GET` | `/sync/datasets/:datasetId/preload` | named dataset version page + lease | `409 SCOPE_NARROWED`, `410 LEASE_EXPIRED`, `422 CAPACITY` |
| `POST` | `/sync/leases/:leaseId/renew` | online-only renewal of the authorization lease | `403` revoked |
| `POST` | `/sync/intents/batch` | batch of typed intents (max 100) | per item `COMMITTED or REJECTED or PENDING or CONFLICTED or INDETERMINATE or UNAUTHORIZED or UNSUPPORTED_VERSION`; whole-request `400` for arbitrary table/credential |
| `GET` | `/sync/intents/:intentId/status` | authenticated status for an indeterminate intent | `404` |
| `GET` | `/sync/datasets/:datasetId/pull?cursor=` | bounded cursor page with tombstones | `403 CURSOR_PARTITION`, `409 RETENTION_GAP` with `fullResync` instruction, `400 CURSOR_TAMPERED` |
| `GET` | `/sync/conflicts/:conflictId` | authored vs server versions | `404` |
| `POST` | `/sync/conflicts/:conflictId/resolution` | versioned domain resolution under current authority | `403` stale resolver, `409` concurrent |
| `POST` | `/sync/repair-advisories` | acknowledge a client repair/reset with disclosed unsynced count (`Idempotency-Key` + `intent_id`, `ZERO_OR_ONE`; a replay returns the first advisory) | `201`, `409` same key with different content |

Server responses never include provider credentials, stack traces or private identifiers (error envelope owned by Feature 53/25). The legacy `/sync/:table`, `/sync/record/:table` and `/sync/offline-pack` stay denied by the profile and are removed after migration. DTOs reject unknown properties, `table`, `tenant_id` and any credential field.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Native (Flutter, Material 3) is the offline surface; portal is online-only and shows only the offline state.

- **Sync status indicator**: states `Synced`, `Syncing`, `Pending (n)`, `Needs attention (n)`, `Offline`, `Server unreachable`; the indicator never shows `Synced` while the server is unreachable or while a conflict is open; tap opens the queue list with each intent's typed state.
- **Queue list**: per intent: operation, saved time, state (`Saved on this device`, `Sending`, `Committed`, `Rejected`, `Conflict`, `Could not confirm`, `Blocked by {intent}`), safe next action (Retry, Review, Discard with warning where policy permits).
- **Dataset header**: "Data as of {time}", "Complete / Partial / Stale", lock/expiry notice; a locked dataset shows why.
- **Conflict screen**: both versions side by side with domain-specific resolve actions; stale resolver sees a denial.
- **Repair / reset**: plain-language warning "N changes have not reached the server. If you reset, they are lost. Export first?" with export/quarantine options where policy permits.
- **Portal**: explicit offline banner "You are offline. Nothing is saved on this device." and no queue (LB-18).
- **Accessibility**: WCAG 2.2 AA; status by text and icon with label; state changes announced; touch targets >= 48 dp; works on 2-3 GB RAM Android over 3G; low-bandwidth: pages <= 100 rows, delta pulls, no images.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Server-side tables (RLS on; `tenant_id` and leaf `organization_id` on each tenant-scoped table; `sync_journey_descriptors` is the one exception, see its row); client stores are Drift/SQLite and are specified in the native features.

| Table | Purpose and constraints |
|-------|-------------------------|
| `sync_journey_descriptors` | versioned descriptor per operation; immutable versions; effective window. Closed global catalogue class (definitions derived from the signed release profile and operation catalogue, never tenant data, so no `tenant_id`), independently reviewed per CLAUDE.md rule 5 and `INV-AUTHZ-028`; RLS read-only for non-service roles; writes only through the governed catalogue/profile path, never a product endpoint |
| `sync_authorization_leases` | principal, partition, `issued_at`, `expires_at`, `revoked_at`, relationship/assignment version; monotonic; revocation by server event |
| `sync_intents` | `intent_id`, `catalogue_operation_id`, principal, tenant, leaf, semantic digest, base version, device id, device sequence, state, result ref; `unique(tenant_id, intent_id)`; `unique(tenant_id, device_id, device_sequence)` |
| `sync_intent_results` | per-intent outcome history (append-only), effect references |
| `sync_change_log` | per dataset: monotonically increasing change id, row ref, version, tombstone flag, `observed_at`; partition columns; retention watermark |
| `sync_cursors` (or signed stateless cursors) | bound to principal/tenant/leaf/dataset/schema; tamper-evident |
| `sync_conflicts`, `sync_conflict_resolutions` | authored/server versions (both retained), class, resolver, version; append-only |
| `sync_repair_advisories` | client-reported repair/reset with unsynced counts and RPO text |

Existing: `offline_packs` and pack-download tables (LMS offline packs) are reconciled to dataset descriptors; the `ALLOWED_SYNC_TABLES` constant (`attendance_records`, `grades`, `clinic_visits`, `security_rounds`, `students`, `classes`) is replaced by the operation allowlist from the signed catalogue; `students`/`classes` are read-only datasets, never write targets. `clinic_visits` (clinical content: diagnosis, treatment, prescription via `sync-clinic.runner.ts`) MUST NOT appear in the generated allowlist: [Feature 07 — Clinical](feature-07-clinical.md) specifies every clinical operation as online-only, so no clinical record type is offline-admissible until that feature and a native profile admit one with duplicate-dose protection; `security_rounds` and `grades` likewise enter only when their owning feature publishes a journey descriptor. Until the generic routes are retired, the release gate must refuse `clinic_visits` writes with zero rows changed. Backfill: none required for intents (no historic server-side queue); change-log is built forward from migration time with a bootstrap snapshot per dataset. Migrations are expand/contract and reversible until the legacy routes are removed.

---

## Security, Privacy & Offline

- **Threats**: replay of intents or cursors across tenants/schools/principals; generic table mutation to write arbitrary data; lost-response duplicates creating double effects; stale authority applying after revocation; timestamp/clock manipulation; tombstone leakage; resurrection of revoked data from caches; shared-device data bleed; credentials stored in payloads; marketing or UI promising guaranteed sync or peer-to-peer.
- **PII classes**: whatever the admitted journeys carry (attendance, grades, clinic or guard records) - treated at the journey's own class; sync metadata (device id, sequence, timestamps) is operational.
- **Audit events** (atomic): `sync.lease.issued|revoked|expired`, `sync.intent.committed|rejected|conflicted|indeterminate|unauthorized`, `sync.cursor.denied`, `sync.conflict.resolved`, `sync.repair.advised`.
- **Offline**: this feature defines the offline-capable portion: only operations with an admitted journey descriptor, as generated allowlisted typed intents, with encrypted per-principal partitions, bounded queue/quota, durable intent, explicit conflict/indeterminate states and custody-aware quarantine or purge (CLAUDE.md rule 6). Never arbitrary HTTP mutations; never private signed file URLs; the portal queues nothing.
- **Signals** (source candidates): offline conflict/intent age, pending age and failed reachability, partition/cursor mismatch, unsupported offline attempts, descriptor mismatch and storage pressure, document expiry and custody failure, stalled queue. Recovery: retain and surface the unresolved intent with a typed next action; never delete on error.

---

## Non-Functional Requirements

| Area | Requirement |
|------|-------------|
| **Performance (p95)** | Planning values, not approved thresholds (UX_SPEC section 9; OWNER-UX-001 Q1: thresholds are frozen from measurement and recorded as versioned profile evidence; a measured value above a planning value is a profile decision, never a silent pass): intent batch of 100 under 1.5 s; pull page (100 rows) under 400 ms; preload page under 600 ms; status read under 150 ms; lease renew under 200 ms. |
| **Phone / network budget** | Pull page <= 30 KB gzipped; intent batch <= 30 KB; delta pulls only after bootstrap; resumable pages; foreground reconciliation completes on a 2-3 GB RAM Android over 3G (about 400 kbit/s, 400 ms RTT) within the profile's measured threshold. |
| **Scale** | Planning values (capacity limits of FIRST_SCHOOL_PORTAL_V1 section 9; LB-33/LB-34 calibrate): per school: 150 staff devices, change-log growth bounded by retention watermark; at most 1,000 pending intents per device; reconnect bursts of 150 devices handled by the sync throttle class (shared NAT budget, LB-34). |
| **Availability / RPO / RTO** | Acknowledged server commits are durable in the primary database; unsynced device data RPO = whatever the device holds (stated per journey, measured); sync outage never blocks online journeys. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent. |
| **Localisation** | School-local time for receipt/observation text; strings externalised; RTL readiness. |
| **Accessibility** | WCAG 2.2 AA; status announcements. |
| **Retention** | Change-log retention window per profile (none invented); results retained for reconciliation window; intents archived after final state. |

---

## Observability & Operations

- **Logs**: redacted structured logs: operation id, intent id hash, result class, partition hash; never payloads or identifiers.
- **Metrics**: `sync_intent_pending_age_seconds`, `sync_intent_result_total{result}`, `sync_cursor_denied_total`, `sync_retention_gap_total`, `sync_conflict_open_total`, `sync_lease_expired_total`, `sync_unsupported_version_total`, `sync_descriptor_mismatch_total`, `sync_repair_advisory_total`.
- **Alerts / SLO**: page on any (count > 0) accepted request carrying a generic table envelope or a `clinic_visits` record type; warn on `sync_intent_pending_age_seconds` p95 and `sync_cursor_denied_total` above thresholds set under OPS-ALERTING-001 (OPEN: owner values, recommended defaults for a first native profile: pending-age p95 above 900 s for 15 minutes; more than 10 cursor denials per device in 10 minutes, treated as probing). SLO target (planning value until the native profile records it): 99.5 percent of intents reach a non-indeterminate state within the reconcile window, defined as 15 minutes of authenticated backend reachability after connectivity returns (OPEN: measured and approved in the native profile with LB-33/LB-34).
- **Audit**: events above.
- **Runbook**: "Stuck indeterminate intents", "Retention gap storm after outage", "Cursor denied spike", "Lease revoked mass event".
- **Support tooling**: school administrator sees per-device queue counts and states (no payload); operators see aggregates.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Idempotency / reconciliation / recovery |
|---------|-----------|------------------------|-----------------------------------------|
| Network loss during send | Timeout | `Could not confirm` | Retry same intent; status read resolves |
| Lost response after commit | Status finds committed | `Committed` | Same effect; no duplicate |
| Process death after local save | Restart sees intent | `Saved on this device` | Resume send |
| Provider outage (effect needs provider) | Effect `PENDING`/`INDETERMINATE` | `Waiting for confirmation` | Reconcile by authenticated status; never retry blind |
| Duplicate request / two devices | `unique(intent_id)` | Same result | None |
| Concurrent edit | Version check | `Conflict` with both versions | Domain resolution |
| Revoked access mid-flow | Lease/tuple recheck | Locked content; intent `UNAUTHORIZED`, retained | Reassign or discard with warning where policy permits |
| Retention gap | Cursor older than watermark | "Refresh needed" | Bounded full resync; intents rebased with conflicts |
| Corrupt/lost key | Client integrity check | Repair screen with RPO | Export/quarantine; reset |
| Clock skew | Server instants authoritative | None | Lease by server expiry |
| Partial write | Transaction | Rollback | Retry |

---

## Rollout, Migration & Feature Flags

- **Release-profile gating**: all `BP-OFFLINE-*` rows are disabled (list C) in `FIRST_SCHOOL_PORTAL_V1`; the legacy sync and offline routes stay denied by `ReleaseAdmissionGuard` in production and by the profile afterwards. A later native profile enables one journey at a time (attendance first) with its descriptor and evidence cohort (Feature 28).
- **Migration order (expand/contract)**: (1) create descriptor, lease, intent, change-log and conflict tables; (2) ship per-operation endpoints behind the profile; (3) migrate Flutter to generated operation records (native features); (4) retire `POST /sync/:table`, `/sync/record/:table` and `/sync/offline-pack`; (5) remove the portal generic queue and stale service worker (LB-18). Each step reversible until (4).
- **Data import**: none; the change-log bootstraps from a per-dataset snapshot.
- **Flag / kill-switch**: profile row per journey; lease revocation is a server-side kill switch for a partition; no environment flag can enable a route.
- **Rollback**: re-enable the legacy routes only inside a non-production runtime; production rollback is to disable the journey row (cached content locks at next contact).

---

## Dependencies, Risks & Open Questions

| Risk | Mitigation |
|------|------------|
| Native app already queues generic table ops (`SyncOperation`) | Phased migration to generated operation records with parity tests (Features 25/27/28) |
| Over-promising offline ("works everywhere") | Descriptor-based claims; unsupported transport rule; copy review |
| Clock and lease complexity | Server-issued monotonic leases; clock-skew tests |
| Reconnect storms on school NAT | Sync throttle class; jittered backoff; foreground reconciliation |
| Graph write paths are backend-only | Client halves of the six atomic rows are anchored in Features 25/27/28; explicit cross-reference. OPEN: the client halves of `STATUS-UX`, `STORAGE-ARCHITECTURE`, `FOREGROUND-RECOVERY`, `DOCUMENT-CUSTODY` and `BP-BLUEPRINT-0674` have no owning feature anchors yet, so those criteria stay unverified (open question 6) |
| Conflict semantics differ per domain | Per-operation conflict contract in the catalogue; no generic default |

**Upstream**: Features 51, 53, 56, LB-09 catalogue, LB-34 budgets. **Downstream**: Features 25, 27, 28, 58 and every offline-capable native journey.

**Open questions**
1. Which operations are offline-capable in the first native profile (attendance only)? - owner via OWNER-UX-001 and LB-18 reversal; assumed attendance only; due before any native profile draft (no native profile exists for the first school, D3.6).
2. Lease duration and change-log retention values - profile evidence from measurement (LB-33/LB-34); none invented.
3. Is a PWA offline profile ever wanted? - owner (OWNER-UX-001); assumed no.
4. Should unresolved indeterminate intents block logout? - UX decision with the native team, before the first native profile is drafted. Recommended default: logout is never blocked (shared devices), but it shows the count of unsynced and indeterminate intents, keeps them in the principal's encrypted partition and requires an explicit confirmation; nothing is sent or purged by logout.
5. Exact catalogue ids for each journey - LB-09.
6. Who anchors the client half of `STATUS-UX`, `STORAGE-ARCHITECTURE`, `FOREGROUND-RECOVERY`, `DOCUMENT-CUSTODY` and the service-worker policy (`BP-BLUEPRINT-0674`)? - engineering lead: either extend the native/portal feature scopes (Features 25, 27, 40, 41) or widen this feature's graph write paths; until decided those criteria cannot be reported VERIFIED.
7. OPEN, engineering lead, before D3 starts: the declared write paths of D3-D5 are `backend/src/offline/**` and `backend/src/sync/**`, without `supabase/migrations`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/*`, yet this spec adds eight server tables, per-operation endpoints and regenerated TypeScript and Dart projections. Recommended default: add them through the task catalogue (same mechanism as [Feature 15](feature-15-durable-process.md) C1); until then anchors are placement, not evidence, and no D3 state is reported VERIFIED.

### PROVISIONAL (2026-12-29, b1229 P4 35): native at-rest intent sealing

Owner question (ADR-011 "Unresolved" 2): may typed intents rest under SQLCipher alone, or do they need per-partition sealing? **Default taken, PROVISIONAL:** per-partition sealing on top of SQLCipher (the stricter choice). The sealing key is derived (HKDF-SHA256) from the ADR-011 local-store key for each (principal, tenant, school), so no new secure-storage entry exists; the request is sealed with AES-256-GCM with the partition as associated data. A missing or unreadable key refuses; sealing never creates a key. The native release gate stays disabled, so this admits nobody.

Native acceptance rows, proved with the production default sealer (only the platform keystore channel, HTTP and the clock are faked):

- Native FR-007: a supported mutation is retained atomically, sealed, with a stable intent id, operation, scope, base and dependency versions; a restart keeps it; a duplicate gesture keeps one; a missing or unreadable key and storage failure refuse with nothing added; another partition, a changed ciphertext or a replaced key leaves the row locked and kept.
- Native FR-012: typed per-item results, no provider credential in a durable payload, and lost response, HTML 200 and process death keep the same indeterminate intent until authenticated status resolves it; the session drain builder's default sealer opens what the foreground sealed.

Follow-up rows (b1229 P4 35, ledger BM-203 to BM-205), proved in `apps/flutter/test/core/offline/intent/p4_35_followup_test.dart`:

- BM-203: a locked intent holds its record until it settles. A later edit of the same record is not sent while the earlier intent is locked; other records still send; after the earlier intent opens again it goes first. A committed row holds nothing.
- BM-204: a sealed request opens only under its own principal, tenant and school: a key context lacking any one of the three does not open it, nor does another account on the same phone.
- BM-205: the sealer reads the local-store key once per database open (ADR-011 "Use"), in addition to the read the open itself makes. It keeps the HKDF extract output, not the store key, for that open. A refused read is not remembered; a key erased while the database is open is noticed at the next open.

### PROVISIONAL (2026-12-31, b1229 b3 P4-35): the native typed-intent journey

The journey a staff member walks for one offline-captured record, and what each step may claim. Nothing here admits an operation: the native release gate stays disabled and `sync.replay` stays unadmitted, so in the shipped build the journey stops at step 1 with a refusal. Catalogue row ids: the existing `BP-OFFLINE-*` rows; no new id is minted.

1. **Capture** (patrol round, or a grade). Production gate: refused before anything is retained or reported as saved. Under an admitting gate (test override only) one sealed intent is retained before the screen says "saved on this device".
2. **Way in.** The home of each role that captures a catalogued record (teacher, security, management) shows the Offline entry. The management home keeps it when its dashboard read fails, which is what happens without a connection (BP-OFFLINE-STATUS-UX-001).
3. **See it.** Home, Offline, "Needs attention": the retained intent of the signed-in principal, tenant and school is named with its state; another principal's intent is not (BP-OFFLINE-INTENT-001, FR-007, FR-023). No id is typed at any step.
4. **Send.** On reconnect the dispatcher sends it under its `intent_id` and applies the typed result; a committed intent leaves the waiting list (BP-OFFLINE-SEND-001).
5. **Server.** While `sync.replay` is unadmitted, `POST /sync/intents`, `POST /sync/intents/batch` and `GET /sync/intents/:intentId/status` answer `RELEASE.OPERATION.DISABLED` to an otherwise authorised teacher and write nothing; a person without a write role is refused `403`. Under them, the intent service on the replayed migration chain commits one attendance record once, answers a replay alike, and refuses a teacher without the stored capture grant and a caller of another tenant.

Proved in `apps/flutter/test/features/offline_attention/native_intent_journey_test.dart` (steps 1 to 4) and `backend/src/sync/sync-native-intent-journey.postgres.repo-contract.test.ts` (step 5). The server commit in step 5 is a service-level proof with a role-label teacher, not admission through the route.

### PROVISIONAL (2026-12-31, b1231 P4-35): admission of stored intents, and attendance intents

CTO ruling, recorded as given; an owner may change it. Catalogue row ids: the existing `BP-OFFLINE-*` rows; no new id is minted.

**Rows and criteria**

- **A-1 (BP-OFFLINE-SEND-001, BP-OFFLINE-JOURNEY-ADMISSION-001): no own right.** `sync.replay` grants nothing and needs no grant of its own on the three intent routes. A stored intent MUST be admitted by exactly the rule of its online operation (role or grant, school, record scope), checked again when it is sent. Accept: a granted teacher is admitted; without the grant, for another school, with a role the online route does not admit, or in a support session (send, batch and status) the answer refuses and nothing is written.
- **A-2: a grant that ended.** A grant that ended between capture and send refuses; the phone keeps the intent under "Needs attention" with a plain reason.
- **A-3: release-restricted runtime.** It keeps answering `RELEASE.OPERATION.DISABLED` on all three routes until `sync.replay` is on its admitted list.
- **A-4: the other sync write routes are unchanged.** The generic envelope and `/sync/record` routes keep the profile gate.
- **A-7 (J053, INV-TIME-001): attendance day.** Both single and batch sends MUST reject a register after today in the tenant's configured timezone with `ATTENDANCE.DATE.INVALID`, without reserving the intent or writing marks. The same intent may be sent when that day begins locally, even before UTC midnight.
- **A-8 (J053, PROVISIONAL): stored capture grant.** An assigned teacher with only a live capture grant can send and recover the status of their own register. If the staff entry cannot resolve one school, refuse. The entry grants no other operation. Check school and assignment again before replay and inside the write.
- **A-5: one effect.** One intent sent twice (retry, double tap, two requests) has one effect.
- **B-1 (BP-OFFLINE-INTENT-001): attendance typed intents.** `apps/flutter` authors a mark and a correction of a register as one `attendance_records.upsert` intent of a whole set of marks; a correction carries the `base_version` the sender saw and never goes without one.
- **B-2 (BP-OFFLINE-CONFLICT-001, FR-032): never overwritten silently.** A register somebody else changed meanwhile is answered as a conflict, left unchanged, and shown to the sender with a plain reason. A correction of a committed register needs a reason that an offline record does not carry, so it is a conflict too (PROVISIONAL, owner question).
- **C-1: device proof is a launch step, not done here.** Before the native release profile is enabled, prove on a real phone: the Android Keystore / iOS Keychain custody of the local-store key, SQLCipher at rest, capture offline, process death, reconnect and send, and the "Needs attention" reasons. No host test stands in for it.

**Sending (PROVISIONAL, b1231 default 14; INV-AUTHZ-597).**

- **A-6 (BP-OFFLINE-SEND-001): one way in.** Every intent MUST be served by the feature 56 replay dispatch, on `POST /sync/intents` and per item on `POST /sync/intents/batch`. Its reservation, its effect and its completion record commit together. A single send without its `Idempotency-Key` (the record's own `idempotency_key`) or without an `intent_id` MUST be refused before any read of the record. Accept: a stored intent is sent, applied once and replayed once.
- A refused or conflicted intent MUST leave no reservation, so a later send is judged again; a conflict is retained once and answers alike.
- Until the replay window and retention are configured (`BP_API_REPLAY_RETENTION_MS`, O-56-1) every send is refused `IDEMPOTENCY.WINDOW.NOT_CONFIGURED`; a batch item answers PENDING, so the phone keeps the intent.
- **J053 (PROVISIONAL):** Recommend `BP_API_REPLAY_RETENTION_MS=2592000000` (30 days) at deployment, not as a code default. Retention must strictly exceed the configured replay window.

The native release gate on the phone stays disabled.

Proved in `backend/src/sync/sync-intent-admission.postgres.repo-contract.test.ts` (A-1 to A-6, B-2 server side) and `apps/flutter/test/features/attendance/attendance_intent_journey_test.dart` (A-2 and B-1, B-2 on the phone).

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **O-57-6** (DECIDED). Who anchors the client halves of STATUS-UX, STORAGE-ARCHITECTURE, FOREGROUND-RECOVERY, DOCUMENT-CUSTODY and the service-worker policy BP-BLUEPRINT-0674? **Decided value:** Assign by surface, not by widening feature 57: STATUS-UX client half to feature 41 (UX journeys); STORAGE-ARCHITECTURE, FOREGROUND-RECOVERY and DOCUMENT-CUSTODY native halves to feature 25 (native offline journeys); BP-BLUEPRINT-0674 service-worker policy to feature 27 (offline boundaries). Each owning spec adds the anchors in its next D1 edit; until then those criteria stay unverified and no native profile can cite them.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-33** (DECIDED-PENDING-EVIDENCE). Performance and capacity budgets introduced by specs: circulation desk (23), revocation propagation and authorization overhead (30), revocation bound (21), timetable slot bounds (89), lease/heartbeat per queue (95), lease and change-log retention (57), export row/byte limits (52), file-proxy exposure (26), audit detection SLO and checkpoint cadence (78), replay window (56). **Decided value:** Adopt each spec's stated value as a provisional planning target, never a claim: loan/return/reserve p95 <= 400 ms and catalogue page p95 <= 600 ms and <= 50 KB gzip (23); revocation propagation p99 <= 5 s and authorization overhead p95 <= 10 ms (21, 30); 2,000 slots per timetable version and 500 per request (89); file proxy 1 MiB or 30 s per boundary (26); audit checkpoint every 1,000 facts or 5 minutes, verifier every 15 minutes, detect and page within 30 minutes (78); lease durations declared per operation and measured (95, 57). Journey latency thresholds are then frozen at 1.5 x measured staging p95 (OWNER-OPS-001-JOURNEYS). Evidence that changes it: LB-24/LB-33 staging measurements recorded with the device specification.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **CAPABILITY-NAMES** (DECIDED). Capability, event and metric names (13 department.read/manage, convention 20, 20 ICT capabilities, 26 native session paths, 57 catalogue ids per journey). **Decided value:** Names in specs are working labels. The target shape domain.resource.action is assigned together with catalogue_operation_id by LB-09 at the 2026-10-24 row freeze for list A, and at admission for anything later; metrics are snake_case with unit suffix and no tenant, learner or free-text label values. No name creates authority. The ICT capability set fits the OWNER-GRANT-001 grant model unchanged as catalogued per-operation capabilities (feature 20 stays disabled in release 1).
- **O-57-1** (DECIDED). Offline-capable operations, PWA offline profile, logout with unresolved intents (57 Q1, Q3, Q4). **Decided value:** Release 1 has none (online-only). The first native profile is assumed attendance only. No PWA offline profile. Logout is never blocked: it shows the count of unsynced and indeterminate intents, keeps them in the principal's encrypted partition and requires explicit confirmation; nothing is sent or purged by logout.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

Anchor mix for this feature: JEST-CASE x208, SPEC-CASE x52.

| Layer | Plan for this feature |
|---|---|
| Unit (Jest, mocked Prisma) | Policy helper (`graph-api-sync-policy-helper.spec.ts`): journey admission, lease monotonicity, cursor binding, send-result state machine, conflict classes and the four required mutants as table-driven cases. Sync and offline services with mocked Prisma (`sync-upsert.service`, `sync-helper.service`, `sync-conflict-read.service`, `offline-preload.service`, `offline-packs.service`). |
| Integration (real PostgreSQL via the canonical Docker battery) | Real PostgreSQL: unique `(tenant_id, intent_id)` and `(tenant_id, device_id, device_sequence)` under concurrent replays from two devices; change-log monotonic ids; retention watermark gap handling; cursor tamper; lease revocation; RLS on every new table; existing `sync-attendance-version-race`, `sync-clinic-race` and `sync-security-round-race` specs stay green. |
| Contract (OpenAPI + generated TypeScript/Dart clients) | OpenAPI for descriptor, preload, lease, intents batch/status, pull, conflicts and repair advisories; `sync-generated-contract.integration.spec.ts` extended so generated TypeScript and Dart clients cannot call a table envelope; DTOs strict (whitelist, forbid non-whitelisted); freshness gate. |
| End-to-end (Playwright, portal) | Portal is online-only: one Playwright check that the offline banner appears, nothing is written to IndexedDB/localStorage, no service worker registers and old registrations are removed (LB-18 evidence). No offline Playwright flows. |
| Device (Flutter integration_test) | Cross-reference: Flutter `integration_test` flows live in Features 25/27/28 (airplane-mode save, kill, restart, reconnect, replay; shared-device logout; corrupt store; lease expiry). This feature supplies the server fixtures they run against. |
| Load / performance (k6) | k6: 150 devices reconnect within 60 seconds each sending 50 intents and pulling 3 pages; p95 within budget, zero duplicate effects, throttle class holds without 429 storms (jittered backoff); change-log growth bounded. |

**Security and isolation negative cases (each is a required test):**

- Foreign tenant/school intent, dataset, cursor, lease and conflict ids are denied (`404`/`403` as specified).
- A cursor from another principal, school, dataset or schema version is denied (`CURSOR_PARTITION`).
- A request naming a table, action envelope or carrying a credential is rejected whole.
- A revoked lease or assignment locks content and returns `UNAUTHORIZED` per intent without deleting it.
- Stale resolver authority cannot resolve a conflict.
- Clock manipulation on the client does not extend a lease.
- Mixed batch isolation: one bad item does not poison others.

**Mutation proofs (revert, watch fail, restore, watch pass):**

- Switch the pull cursor to `updated_at` timestamps and watch the PULL anchors fail; restore (required mutant 1).
- Drop the partition columns from the cursor binding and watch the cursor-denied anchors fail; restore (required mutant 2).
- Switch conflict handling to discard-on-conflict and watch the CONFLICT anchors fail; restore (required mutant 3).
- Remove the unique `intent_id` and watch the SEND anchors fail; restore (required mutant 4).
- Let lease expiry use the client clock and watch the PRELOAD 0673 anchors fail; restore.

Standard gates for every task of this feature: `docker info` first (a dead daemon makes a run exit 0 with an empty log), then `node scripts/canonical-backend-verification.mjs run` followed immediately by `check`; coverage gate 99/99/99/81 (lines/statements/functions/branches); `bash scripts/ci-local-gates.sh` including the `tsc` gate (ts-jest is transpile-only); god-file caps (backend services <= 200 lines, controllers <= 150, portal source <= 300, Flutter lib <= 200; specs exempt, extract `-helper.ts` files instead); `backend/openapi.json` freshness (`cd backend && npm run swagger:export`) and regenerated TypeScript/Dart projections; semgrep invariants ratchet (`scripts/semgrep-invariants-ratchet.sh`, finding count may not exceed `.semgrep-baseline`); portal `pnpm --filter @brightpath/portal test`; Flutter `flutter test` with `FLUTTER_SUPPRESS_ANALYTICS=true`. Every guard is proven by a mutation proof (revert the guard, watch the anchor fail, restore, watch it pass) and recorded in `scripts/masterpiece/state.json` with the clause id (`spec_clauses`).

---

## DevSecOps & Supply Chain

**STRIDE per operation group**

| Threat | Scenario | Control |
|---|---|---|
| Spoofing | A device replays another principal's intents or cursor | Principal/tenant/school bound into intent and signed cursor; session-only identity |
| Tampering | Cursor or intent payload altered; table envelope injected | Signed cursors; semantic digest; strict DTOs; no table names |
| Repudiation | User denies an intent or resolver denies a resolution | Atomic audit with intent id, device sequence, actor, version |
| Information disclosure | Tombstones or datasets leak across partitions; credentials in payloads | Partition-bound cursors; scope predicates; credential rejection; redacted logs |
| Denial of service | Reconnect storms or batch flooding | Batch max 100; sync throttle class; jittered backoff; paged pulls |
| Elevation of privilege | Stale lease/assignment applies a write after revocation | Replay authorization tuple recheck at send; lease monotonic expiry |

**OWASP API Top 10 / ASVS mapping**

- API1 BOLA on intent/dataset/conflict ids; API2 broken authentication via session-only identity.
- API3 property-level authorization: whitelist, no `table`/`tenant_id`.
- API4 unrestricted resource consumption: batch and page limits, throttles.
- API6 sensitive business flows: sends are idempotent, status-reconciled.
- API8 misconfiguration: legacy generic routes denied; API9 inventory: routes in OpenAPI and classification file.

- OWASP API Top 10 mapping for this feature is given per row; ASVS V4 (access control), V5 (validation), V7 (error handling and logging) and V13 (API) are the controlling chapters.

**SAST / DAST / semgrep:** Semgrep: a controller accepting a `:table` path parameter for writes fails; Prisma writes from sync code without tenant predicate fail; `Date.now()`/client time used for lease expiry fails; payload logging in sync code fails. Baseline must not grow.

**Secrets:** No provider credentials in intents (rejected); lease and cursor signing keys live in the key-custody lane (OPS-KEYS-001), rotated there, never in code or logs.

**Dependencies and SBOM:** No new runtime dependency planned. A signing library for cursors/leases would reuse the existing platform crypto; any new package needs licence, maintenance, CVE review and a pinned lockfile entry. SBOM impact recorded.

**Least privilege:** `service_role` queries carry explicit tenant + leaf + resource predicates; migrations create RLS for non-bypass roles; no `anon` grants; the sync change-log writer uses a narrow database role.

---

## Code Quality & Consistency

**Layering.** controller (`sync*.controller.ts`, `offline*.controller.ts`) -> service (`sync-upsert.service.ts`, `sync-helper.service.ts`, `offline-packs.service.ts`, `offline-preload.service.ts`) -> helpers (`sync-offline-authz.ts`, `sync-upsert-authz.ts`, `sync-tenant-scope.helper.ts`, `sync-pull.util.ts`, `sync-role-expansion.helper.ts`).

**Reuse (named modules).**

- `sync-offline-authz.ts` and `sync-upsert-authz.ts` replay authorization tuple code (extend, do not duplicate)
- `sync-conflict-read.service.ts` conflict detection
- `offline-preload-scope.helper.ts` and `offline-preload-attendance.util.ts` for dataset scoping
- `sync-generated-contract.integration.spec.ts` for client contract checks
- Feature 56 reservation service for idempotency
- Flutter `core/offline/*` (native features)

**Naming and errors.** Registered error codes (`CURSOR_PARTITION`, `RETENTION_GAP`, `LEASE_EXPIRED`, `SCOPE_NARROWED`, `UNSUPPORTED_VERSION`); vocabulary "intent", "journey descriptor", "lease", "dataset" used exactly; no "table" in new public names.

**File-size caps.** Services <= 200 lines, controllers <= 150: new logic in helper files; do not grow `sync-upsert.service.ts`, `sync.controller.ts` or `sync-helper.service.ts`.

**Generated code.** OpenAPI and TypeScript/Dart projections regenerated through pinned scripts; `packages/dart-sdk` generated code untouched by hand.

**Sibling consistency.** Same typed-result vocabulary as Features 25 and 56; same descriptor and evidence-cohort vocabulary as Features 27 and 28.

---

## UX Content, Design System & Accessibility

**Design system.** Native Material 3 (Flutter) with Cupertino adaptations; portal MUI v7 only for the offline banner; no WebView; no Tailwind.

**Information architecture.** Native: a persistent status chip in the app bar -> Queue screen -> Intent detail / Conflict / Repair. Portal: banner only.

**Copy and microcopy (plain language, say what to do).**

| Situation | Text |
|---|---|
| Saved locally | Saved on this device. Not sent yet. |
| Could not confirm | We could not confirm this was received. Your work is kept. Try again. |
| Server unreachable | You are connected to Wi-Fi but we cannot reach the school server. Changes are not synced. |
| Conflict | This changed on the server while you were away. Choose which to keep or merge. |
| Reset warning | {n} changes have not reached the server. If you reset, they are lost. Export first? |
| Stale data | Data as of {time}. It may be out of date. |
| Locked | This data is locked because your access changed. Connect to refresh. |

**Localisation / RTL readiness.** Strings externalised for local languages once the profile names them; school-local time; plain language at a low reading level; RTL readiness through logical layout.

**Responsive and low-bandwidth.** Pages and batches <= 30 KB; delta pulls; resumable; no images; foreground reconciliation; measured on a current low-end Android over 3G (profile thresholds).

**WCAG 2.2 AA checks and how they are tested.**

| Check | How tested |
|---|---|
| Status chip and queue states exposed as text with semantics | Flutter semantics tests |
| Touch targets >= 48 dp, destructive reset requires confirmation | Widget tests |
| Contrast >= 4.5:1; no meaning by colour alone | Golden + contrast check |
| Screen reader announces state changes | TalkBack manual pass + semantics tests |
| Reset warning reachable by keyboard/switch access | Accessibility scanner |

---

## Compliance & Data Governance

**Data classes and minimisation.**

| Class | Examples in this feature | Minimisation rule |
|---|---|---|
| Journey data | attendance, grades, clinic or guard records carried by admitted intents | Treated at the journey's own class; only allowlisted fields |
| Sync metadata | device id, sequence, timestamps, lease | Operational; no location |
| Conflict versions | authored and server versions | Same class as the aggregate; access to both only for authorized resolvers |
| Audit facts | intent/result events | Ids and states only |

**Lawful basis and consent.** The school is controller for journey data; offline storage on staff devices is covered by the school's device policy and LB-08 matrix (open). No consent is needed for operational metadata beyond staff terms.

**Retention and deletion.** Intents archived after final state and reconcile window; change-log retention watermark per profile (none invented); local device data purged on logout/revocation per the descriptor; backups follow platform retention.

**Subject access / export.** Rights requests for journey data follow the journey's own rules; sync metadata is included in staff data exports on request.

**Cross-border transfer.** No transfer: data stays between device and the NestJS API in the chosen hosting region (LB-28); no third-party sync provider.

**Processors.** Hosting only (Vercel, Supabase).

**Audit trail.** Atomic audit events listed in Security; lease issue/revoke audited.

All values that need a legal or policy decision are tracked in owner decision LB-08 (legal matrix) and are not invented here.

---

## Documentation & Support

- Swagger for every new sync operation with examples of each typed result, cursor error and full-resync instruction.
- `API_DESIGN_SPEC.md` section 4 updated to the descriptor/intent/pull model; deprecation note for `/sync/:table`.
- Native developer guide: how to declare a journey descriptor and generated operation record.
- School admin guide: what offline can and cannot do per journey; what "Needs attention" means; what a reset loses.
- Runbooks: stuck indeterminate intents, retention-gap storm, cursor-denied spike, mass lease revocation.
- Release notes; support route: school administrator, then platform support with counts and states only.

---

## Blueprint Reconciliation

BLUEPRINT.md offline chapters (candidates BP-CAND-0018, 0069, 0070, 0185, 0303, 0308, 0310-0315, 0318, 0320, 0322, 0406-0408, 0483, 0484, 0623, 0673, 0674 and the BP-OFFLINE-* family) describe preload, typed intents, bounded cursor pulls, idempotent sends, domain conflicts, repair and honest status. All are reconciled as `ACCEPTED` future specifications; the six atomic `BP-OFFLINE-*` rows have individual owners and ACs; profile cells `BP_GLOBAL_AC_001..012` remain `PENDING`.

| Requirement | Kind | Candidate(s) | BLUEPRINT.md source | Disposition |
|---|---|---|---|---|
| `BP-OFFLINE-APPROVAL-DRAFT-001` | control prerequisite | BP-CAND-0323 | L2498 11.5 Per-journey activation contract | DECISION::BP-OFFLINE-APPROVAL-DRAFT-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-OFFLINE-CONFLICT-001` | table | BP-CAND-0185, BP-CAND-0313, BP-CAND-0315, BP-CAND-0408, BP-CAND-0483, BP-CAND-0524, BP-CAND-0623, BP-CAND-0765 | L1577 6.4 Safe grade-entry interaction; L2440 11.3 Pull and outbound operation contrac; L2463 11.4 Conflict and reconciliation semanti; L3242 14.8 Offline synchronization; L3900 17.9 Offline intent and synchronization; L4576 Marki | DECISION::BP-OFFLINE-CONFLICT-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-OFFLINE-DOCUMENT-CUSTODY-001` | control prerequisite | BP-CAND-0324 | L2499 11.5 Per-journey activation contract | DECISION::BP-OFFLINE-DOCUMENT-CUSTODY-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-OFFLINE-FOREGROUND-RECOVERY-001` | control prerequisite | BP-CAND-0330 | L2538 11.7 Truthful degraded UX and execution | DECISION::BP-OFFLINE-FOREGROUND-RECOVERY-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-OFFLINE-INTENT-001` | table | BP-CAND-0018, BP-CAND-0070, BP-CAND-0185, BP-CAND-0303, BP-CAND-0310, BP-CAND-0312, BP-CAND-0318, BP-CAND-0407, BP-CAND-0483, BP-CAND-0524, BP-CAND-0623, BP-CAND-0673, BP-CAND-0747, BP-CAND-0765 | L250 1.5 Offline surface contract; L582 2.11 Offline datasets and operation queu; L1577 6.4 Safe grade-entry interaction; L2381 11. Offline & Degraded Operation; L2416 11.2 Local data and custody; L2432 11.3 Pull and outbound oper | DECISION::BP-OFFLINE-INTENT-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-OFFLINE-JOURNEY-ADMISSION-001` | control prerequisite | BP-CAND-0326 | L2503 11.5 Per-journey activation contract | DECISION::BP-OFFLINE-JOURNEY-ADMISSION-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-OFFLINE-PRELOAD-001` | table | BP-CAND-0303, BP-CAND-0308, BP-CAND-0310, BP-CAND-0524, BP-CAND-0673, BP-CAND-0674 | L2381 11. Offline & Degraded Operation; L2399 11.1 Surface and journey envelope; L2416 11.2 Local data and custody; L4576 Marking Attendance; L6626 Downloadable Content; L6637 Downloadable Content | DECISION::BP-OFFLINE-PRELOAD-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-OFFLINE-PULL-001` | table | BP-CAND-0069, BP-CAND-0311, BP-CAND-0322, BP-CAND-0406, BP-CAND-0484 | L577 2.11 Offline datasets and operation queu; L2426 11.3 Pull and outbound operation contrac; L2496 11.5 Per-journey activation contract; L3229 14.8 Offline synchronization; L3906 17.9 Offline intent and synchronization | DECISION::BP-OFFLINE-PULL-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-OFFLINE-REPAIR-001` | table | BP-CAND-0308, BP-CAND-0314, BP-CAND-0408, BP-CAND-0483, BP-CAND-0524, BP-CAND-0623, BP-CAND-0673, BP-CAND-0747, BP-CAND-0765 | L2399 11.1 Surface and journey envelope; L2455 11.3 Pull and outbound operation contrac; L3242 14.8 Offline synchronization; L3900 17.9 Offline intent and synchronization; L4576 Marking Attendance; L5747 Logbook Management; L6626 | DECISION::BP-OFFLINE-REPAIR-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-OFFLINE-SEND-001` | table | BP-CAND-0018, BP-CAND-0070, BP-CAND-0303, BP-CAND-0313, BP-CAND-0320, BP-CAND-0407, BP-CAND-0484, BP-CAND-0524, BP-CAND-0623, BP-CAND-0673, BP-CAND-0747, BP-CAND-0765 | L250 1.5 Offline surface contract; L582 2.11 Offline datasets and operation queu; L2381 11. Offline & Degraded Operation; L2440 11.3 Pull and outbound operation contrac; L2483 11.4 Conflict and reconciliation semanti; L3234 14.8 O | DECISION::BP-OFFLINE-SEND-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-OFFLINE-STATUS-UX-001` | control prerequisite | BP-CAND-0329 | L2530 11.7 Truthful degraded UX and execution | DECISION::BP-OFFLINE-STATUS-UX-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-OFFLINE-STORAGE-ARCHITECTURE-001` | control prerequisite | BP-CAND-0309 | L2407 11.2 Local data and custody | DECISION::BP-OFFLINE-STORAGE-ARCHITECTURE-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-OFFLINE-UNSUPPORTED-TRANSPORT-001` | control prerequisite | BP-CAND-0332 | L2555 11.8 Conformance and non-goals | DECISION::BP-OFFLINE-UNSUPPORTED-TRANSPORT-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-OFFLINE-VERIFICATION-001` | control prerequisite | BP-CAND-0331 | L2546 11.8 Conformance and non-goals | DECISION::BP-OFFLINE-VERIFICATION-001 / APPROVED_REQUIREMENT (future specification) |

**Contradictions and resolutions**

| # | Blueprint statement | Contradicts | Resolution |
|---|---------------------|-------------|------------|
| 1 | Only generated, allowlisted operation records are queued; never arbitrary HTTP mutations (CLAUDE.md rule 6; 0070/0312). | `POST /sync/:table` accepts a table name from `ALLOWED_SYNC_TABLES`; Flutter `SyncOperation(table, entityId, data)`; portal `queue-manager.ts` replays headers with a Bearer token. | Resolved by this feature (per-operation endpoints) and LB-18 (portal queue disabled). OPEN part: native migration timing - decision ids LB-18 reversal, Features 25/27/28. |
| 2 | No generic timestamp/server/client win erases evidence (CONFLICT AC). | Server upsert can still let a write without a base version win (409 only when a base is older than the server). | Native queue: a change stays in review unless a named person chose "keep mine" against a specific server version; a newer server record is never silently overwritten; attendance marks on a submitted, completed or approved register stay in review until the server's correction path exists. Server: per-operation conflict contracts still required; commutative merge only when proven. |
| 3 | Durable intent identity is independent of transport `request_id` (INTENT AC). | Idempotency by client-supplied `reference` windows in other modules; queue ids local to device. | Resolved: `intent_id` unique per tenant; Feature 56 owns the reservation. |
| 4 | Cursor bound to partitions and demanding explicit full resync (PULL AC). | `sync-pull.util.ts` uses a timestamp cursor (`updated_at`) per table. | Resolved: change-log with monotonically increasing ids and signed bound cursors; timestamp cursor is a required failing mutant. |
| 5 | Offline is per journey with a descriptor (JOURNEY-ADMISSION). | `GET /offline/preload` bundles rosters and attendance for any listed staff role with no descriptor. | Resolved: descriptor and dataset preload; legacy bundle retired. |
| 6 | Online but unreachable backend is "unavailable" not synced (STATUS-UX). | Portal `useOffline` derives state from `navigator.onLine`. | Resolved by LB-18 (portal queue off) and native status rules. |
| 7 | Offline-capable journeys exist. | Release profile: online-only, all six atomic rows disabled; OWNER decisions LB-18. | Resolved by scope: specified for later native profiles; nothing enabled in V1. |
| 8 | PWA offline is supplemental. | CLAUDE.md: PWA is profile-approved supplemental access only. | Kept; PWA remains unsupported for native-only operations. |

---

## Acceptance Criteria (Gherkin)

**Anchor scope.** The graph write paths of this feature are backend-only, so every D2-D5 anchor proves the server half of its scenario: descriptors, leases, typed per-item results, cursor binding and denial, conflict reads, refusal of generic envelopes, and that no server response claims more than it knows. Steps that name the app, the UI, local storage, the service worker or the device (kill, restart, quota, key loss, logout, "shows unavailable", "displays observation time") describe the user-visible outcome the server contract must make possible. Their device half is proven by the `DART-CASE`/`DEVICE-CASE` anchors of Features 25, 27 and 28 for the six atomic rows (`PRELOAD`, `INTENT`, `PULL`, `SEND`, `CONFLICT`, `REPAIR`). For the control criteria `STATUS-UX`, `STORAGE-ARCHITECTURE`, `FOREGROUND-RECOVERY`, `DOCUMENT-CUSTODY` and `BP-BLUEPRINT-0674` (service-worker policy), no other feature file anchors the client half today (see the OPEN risk in Dependencies); such a criterion is not VERIFIED until both halves have passing anchors.

### US-57.1 — Preload one named, authorized dataset

#### Scenario: Unavailable and stale datasets are labelled, never complete
*Acceptance criteria:* BP-OFFLINE-PRELOAD-AC-001

*   **Given** a dataset descriptor with schema, bounds and a revocation policy
*   **When** the app preloads first-run offline, with a revoked or narrowed scope, a partial page, a cursor gap, an expired lease or a full capacity
*   **Then** the dataset is labelled `UNAVAILABLE` or `STALE` with the reason
*   **And** it is never shown as complete or current

#### Scenario: An installable surface without an admitted journey queues nothing
*Acceptance criteria:* BP-BLUEPRINT-0303-R01-AC-001, BP-BLUEPRINT-0303-R02-AC-001, BP-BLUEPRINT-0303-R03-AC-001

*   **Given** an installable surface with no admitted journey contract
*   **And** a declared attendance intent that has a contract
*   **When** a business mutation is queued on the surface without a contract
*   **And** the declared attendance intent is saved locally
*   **Then** the unadmitted mutation cannot be queued
*   **And** the declared attendance intent may stay local
*   **And** settlement and publication remain server-authoritative

#### Scenario: An incomplete descriptor blocks preload and queue activation
*Acceptance criteria:* BP-BLUEPRINT-0308-R01-AC-001, BP-BLUEPRINT-0308-R02-AC-001

*   **Given** a journey descriptor missing a schema, queue bound, revocation policy or reset behaviour
*   **And** a compatible complete descriptor
*   **When** preload or queue activation is attempted with each
*   **Then** the incomplete descriptor prevents activation
*   **And** the complete descriptor displays its freshness and device-loss boundary

#### Scenario: Profile switches never reveal a prior principal and key loss is declared
*Acceptance criteria:* BP-BLUEPRINT-0310-R01-AC-001, BP-BLUEPRINT-0310-R02-AC-001

*   **Given** principal A with a cached partition on a shared device
*   **When** principal B signs in, or tenant/school/profile is switched, or keys or device bytes are lost
*   **Then** A's data is not revealed to B
*   **And** lost keys or bytes produce the declared loss state
*   **And** no recovery promise and no current balance or role assertion is made

#### Scenario: Revocation or lease expiry locks cached content immediately
*Acceptance criteria:* BP-BLUEPRINT-0673-R01-AC-001, BP-BLUEPRINT-0673-R02-AC-001

*   **Given** cached content under a signed authorization lease
*   **When** a relationship revocation or lease expiry is observed
*   **And** the app restarts or the wall clock is set back
*   **Then** cached content locks immediately
*   **And** a restart or stale wall clock cannot prolong the admitted lease

#### Scenario: A service worker never caches signed private URLs or generic mutations
*Acceptance criteria:* BP-BLUEPRINT-0674-AC-001

*   **Given** a PWA policy check on the service worker
*   **When** a signed private URL is cached or a generic mutation is queued in the service worker
*   **And** the user logs out or switches tenant
*   **Then** the PWA policy check fails
*   **And** approved projections lock or purge

#### Scenario: A retained encrypted report shows its as-of identity and expires
*Acceptance criteria:* BP-OFFLINE-DOCUMENT-CUSTODY-AC-001

*   **Given** an approved encrypted retained report
*   **When** it is viewed offline, reaches its expiry or its access is revoked
*   **Then** it displays its as-of identity
*   **And** it locks or purges at expiry or revocation
*   **And** offline viewing neither renews read authority nor implies current data

#### Scenario: A new route or command without a descriptor cannot enable offline
*Acceptance criteria:* BP-OFFLINE-JOURNEY-ADMISSION-AC-001

*   **Given** a route or native command added without a row-equivalent custody, conflict and recovery contract
*   **When** offline behaviour is requested for it
*   **Then** offline behaviour is not enabled
*   **And** a PWA may remain unsupported for a native-only admitted operation

---

### US-57.2 — Retain one supported authored mutation as a typed intent

#### Scenario: One visible intent survives process death and duplicate gestures
*Acceptance criteria:* BP-OFFLINE-INTENT-AC-001

*   **Given** an authored mutation with an admitted contract
*   **When** the app dies, storage is under pressure, the user double-taps, the schema migrates or the encryption key fails
*   **Then** exactly one visible intent is preserved or the save is explicitly refused before it is called saved
*   **And** no transport `request_id` becomes its identity

#### Scenario: An unreachable backend keeps the intent pending until foreground recovery
*Acceptance criteria:* BP-BLUEPRINT-0018-R01-AC-001, BP-BLUEPRINT-0018-R02-AC-001

*   **Given** the interface is online but the authenticated backend is unreachable
*   **When** an intent is created
*   **And** background work is killed and the app resumes in the foreground
*   **Then** the pending intent is retained and the UI shows unavailable
*   **And** foreground recovery completes the send
*   **And** no early commit is reported

#### Scenario: Arbitrary table names, credentials and unsupported payloads are refused before saving
*Acceptance criteria:* BP-BLUEPRINT-0070-R01-AC-001, BP-BLUEPRINT-0070-R02-AC-001

*   **Given** a queue request naming an arbitrary table, carrying a credential or an unsupported operation payload
*   **And** a supported intent with base and dependency versions
*   **When** each is queued and the app restarts
*   **Then** the unsupported request is refused before any saved UI
*   **And** the supported intent retains its base/dependency versions and original identity through restart

#### Scenario: A drafted grade conflicts with a changed server assignment and never publishes
*Acceptance criteria:* BP-BLUEPRINT-0185-R02-AC-001, BP-BLUEPRINT-0185-R03-AC-001

*   **Given** an offline draft authored against assignment and policy version 1
*   **When** the server assignment or policy changes to version 2 and the device reconnects
*   **Then** both versions are retained with an explicit conflict
*   **And** no queued draft publishes a grade

#### Scenario: A generated command keeps identity across restart
*Acceptance criteria:* BP-BLUEPRINT-0312-R01-AC-001

*   **Given** arbitrary table/action envelopes and credentials
*   **And** a generated command with an intent, idempotency key, semantic digest, sequence and dependencies
*   **When** the envelopes are submitted
*   **And** the app restarts and the command is re-sent
*   **Then** envelopes and credentials are rejected
*   **And** the command keeps the same intent, key, digest, sequence and dependencies

#### Scenario: A replayed local message yields one append or a visible rejection
*Acceptance criteria:* BP-BLUEPRINT-0318-R02-AC-001

*   **Given** a local message authored offline
*   **When** the app restarts and replays it
*   **Then** one accepted append or a visible rejection results
*   **And** local save never displays provider delivery or authenticated read

#### Scenario: A mixed batch gets a typed result per item and no credential in the payload
*Acceptance criteria:* BP-BLUEPRINT-0407-R01-AC-001, BP-BLUEPRINT-0407-R02-AC-001

*   **Given** a batch with committed, conflicting, unauthorized and unsupported-version items
*   **When** the batch is sent
*   **Then** each item receives its own typed result
*   **And** no provider credential enters the durable payload

#### Scenario: A custody change after local save shows the retained intent or an explicit recovery
*Acceptance criteria:* BP-BLUEPRINT-0483-R01-AC-001, BP-BLUEPRINT-0483-R02-AC-001, BP-BLUEPRINT-0483-R03-AC-001

*   **Given** the app was killed after a local save
*   **And** the device custody changed
*   **When** the app restarts
*   **Then** the retained allowed intent or an explicit lock/purge recovery is shown
*   **And** the UI never falsely claims server commitment

#### Scenario: Structured stores survive restart and the service worker never serves private responses
*Acceptance criteria:* BP-OFFLINE-STORAGE-ARCHITECTURE-AC-001

*   **Given** native Drift/SQLite and PWA IndexedDB stores with committed local intent
*   **When** both are restarted
*   **And** the service worker handles an authenticated request
*   **Then** no committed local intent is lost
*   **And** the service worker never returns a generic authenticated response from cache

---

### US-57.3 — Send each intent exactly once and reconcile the unknown

#### Scenario: Crash, lost response and authorization change never create a second effect
*Acceptance criteria:* BP-OFFLINE-SEND-AC-001

*   **Given** an intent with a bound idempotency key and dependencies
*   **When** the app crashes before and after send, retries with distinct `request_id` values, loses the response, hits a dependency failure, meets an authorization change and an indeterminate partial effect graph
*   **Then** no semantically new intent or extra effect node is created
*   **And** the server-issued set is unchanged
*   **And** the existing intent is not discarded as success

#### Scenario: A changed role or roster yields a typed outcome before any effect
*Acceptance criteria:* BP-BLUEPRINT-0313-R01-AC-001, BP-BLUEPRINT-0313-R02-AC-001

*   **Given** an intent captured before a role, profile or roster change
*   **When** the intent is sent after the change
*   **Then** it receives a typed changed-authority or conflict outcome before effect
*   **And** committed, rejected and indeterminate are distinguishable after reconnect

#### Scenario: An uncertain effect stays indeterminate until authenticated status resolves it
*Acceptance criteria:* BP-BLUEPRINT-0320-R01-AC-001

*   **Given** a possible effect with connection loss, a malformed proxy response or process death
*   **When** the app retries or restarts
*   **Then** the same indeterminate operation is retained
*   **And** only authenticated status can resolve it

#### Scenario: A log authored under limits yields one intent and duplicate sync adds no work evidence
*Acceptance criteria:* BP-BLUEPRINT-0623-FRESH021-AC-001

*   **Given** a log authored under an admitted queue, key and schema limit
*   **When** the app is killed before or after local commit and server acknowledgement
*   **And** sync arrives duplicated or out of order
*   **Then** exactly one visible allowed intent exists or the save is refused before "saved"
*   **And** duplicate or out-of-order sync returns the same version or an explicit conflict
*   **And** no duplicate work evidence is created

#### Scenario: Foreground resume reconciles when background work is disabled
*Acceptance criteria:* BP-OFFLINE-FOREGROUND-RECOVERY-AC-001

*   **Given** battery or data saver disables background work
*   **And** the process is killed
*   **When** the app resumes in the foreground on the named low-end network and device envelope
*   **Then** the queue reconciles without background execution

---

### US-57.4 — Pull bounded cursor pages and checkpoint only after commit

#### Scenario: Tombstone, order, crash, tamper, gap and revocation cannot skip or cross partitions
*Acceptance criteria:* BP-OFFLINE-PULL-AC-001

*   **Given** a pull with tombstones, duplicates, reordering and a retention window
*   **When** the app crashes, the cursor is tampered with, a retention gap is crossed, the tenant is switched or access is revoked
*   **Then** the checkpoint never advances beyond unapplied data
*   **And** no data crosses partitions

#### Scenario: A principal or school switch mid-pull fences the old partition
*Acceptance criteria:* BP-BLUEPRINT-0069-R01-AC-001

*   **Given** a pull in progress for principal A and school 1
*   **When** the principal or school is switched and the old cursor and tombstone are replayed
*   **And** a retention gap is met
*   **Then** the old partition stays fenced
*   **And** an explicit bootstrap runs before the checkpoint advances

#### Scenario: A crash mid-tombstone page keeps the old cursor
*Acceptance criteria:* BP-BLUEPRINT-0311-R01-AC-001

*   **Given** a tombstone page with equal timestamps
*   **When** the app crashes halfway through the page and restarts
*   **Then** the old durable cursor remains
*   **And** the restart replays safely
*   **And** no change is lost and no unauthorized tombstone is granted

#### Scenario: A cached timetable shows its observation time and locks on revocation
*Acceptance criteria:* BP-BLUEPRINT-0322-R02-AC-001

*   **Given** a cached timetable inside its accepted custody and expiry boundary
*   **When** revocation or expiry is observed, or a cursor gap occurs
*   **Then** the timetable displays its observation time
*   **And** the approved lock/purge happens on authenticated observation
*   **And** the offline client is not claimed to learn remote revocation instantly
*   **And** a cursor gap requires a scoped full resync

#### Scenario: Another school's cursor is denied and a gap demands a bounded full resync
*Acceptance criteria:* BP-BLUEPRINT-0406-AC-001

*   **Given** a pull cursor from school A
*   **And** a retention gap
*   **When** school B reuses the cursor and crosses the gap
*   **Then** the mismatched cursor is denied
*   **And** an explicit bounded full resync is returned instead of silently missing tombstones

#### Scenario: Generic table mutation and foreign cursor are denied and the loss RPO stays explicit
*Acceptance criteria:* BP-BLUEPRINT-0484-R01-AC-001, BP-BLUEPRINT-0484-R02-AC-001

*   **Given** a generic table mutation replay and another tenant's cursor
*   **And** a device lost before sync
*   **When** both requests are sent and the device is lost
*   **Then** both invalid requests are denied
*   **And** the physical-loss RPO remains explicit

#### Scenario: A preload answer asked before a revocation writes nothing and leaves the lock
*Acceptance criteria:* FR-031-AC-1

*Device tests: `apps/flutter/test/core/offline/pull/pull_projection_revocation_test.dart`, titles "a preload answer asked before a revocation writes nothing and leaves the lock", "a revocation seen with nothing stored still stops the preload that was out", "on a copy already locked for capacity, a revocation seen meanwhile still wins", "a late refusal carrying a dataset label does not unlock the copy" and "no further page is asked once authority is lost".*

*   **Given** a preload whose request is out
*   **When** lost authority is observed before its answer arrives, with or without a stored descriptor
*   **Then** no row and no descriptor is written and no lock is cleared
*   **And** no further page is asked

#### Scenario: A pull answer asked before a revocation writes nothing
*Acceptance criteria:* FR-031-AC-2

*Device tests: `pull_projection_revocation_test.dart`, title "a pull answer asked before a revocation is dropped even with nothing stored"; `apps/flutter/test/sync/feature57_native_rows_c_test.dart`, the FR-016 title.*

*   **Given** a pull whose request is out
*   **When** the server refuses another request for lost authority before the answer arrives
*   **Then** the answer reports the partition locked, writes no row and moves no cursor

#### Scenario: Of two writers of one copy the answer that was in flight across the other is dropped
*Acceptance criteria:* FR-031-AC-3

*Device tests: `pull_projection_revocation_test.dart`, titles "a bootstrap pull overtaken by a preload is dropped", "a preload overtaken by a bootstrap pull is dropped" and "a preload run stops when a pull changes the copy between its pages".*

*   **Given** a pull and a preload of one partition
*   **When** one commits while the other's request is out
*   **Then** the late pull reports incomplete, or the late preload returns `CURSOR_GAP`
*   **And** the rows and cursor the first one committed stay

#### Scenario: A preload asked after a revocation may refresh the locked copy
*Acceptance criteria:* FR-031-AC-4

*Device tests: `pull_projection_revocation_test.dart`, title "a preload asked after the revocation refreshes the locked copy".*

*   **Given** a locked partition
*   **When** a preload is requested afterwards and the server grants it
*   **Then** its rows replace the copy and the lock is cleared

#### Scenario: A page that locks its own stale copy does not end the run
*Acceptance criteria:* FR-031-AC-5

*Device tests: `pull_projection_revocation_test.dart`, the two page preload titles, one per state a page can write.*

*   **Given** a preload of two pages
*   **When** the first page's dataset is stale
*   **Then** the second page is asked for and both pages are stored
*   **But** lost authority or an exceeded bound on a page ends the run

#### Scenario: A late full-resync demand is dropped and a late revocation still locks
*Acceptance criteria:* FR-031-AC-6

*Device tests: `pull_projection_revocation_test.dart`, titles "a late resync refusal against a copy a preload replaced neither purges nor marks it", "a late resync refusal leaves a newer pull and its cursor alone" and "a late revocation against a replaced copy still locks it".*

*   **Given** a pull whose request is out while another writer replaces the copy
*   **When** the pull is answered with a full-resync demand
*   **Then** the newer rows and cursor stay and nothing is marked or locked
*   **But** an answer refusing for lost authority locks the partition

#### Scenario: A pull asked under one school writes nothing once the session is on another
*Acceptance criteria:* FR-031-AC-7

*Device tests: `pull_projection_refresh_test.dart`, titles "a pull asked under one school writes nothing once the session is on another", "nothing is sent or written while the session is being re-established" and "a pull asked before a same school refresh still applies after it".*

*   **Given** a pull out for one school
*   **When** the session is re-established on another school, or is still being re-established
*   **Then** the answer writes no row and moves no cursor
*   **But** after a refresh of the same school the answer applies

#### Scenario: A revocation answered after a school switch locks the school it names
*Acceptance criteria:* FR-031-AC-8

*Device tests: `pull_projection_revocation_test.dart`, the "arriving after a school switch" titles (a pull, a refused preload, a revoked preload page, a refused and a revoked lease renewal) and "a late revocation is found by a later reader even when nothing was stored".*

*   **Given** a request out for one school
*   **When** the person switches school and the answer then says authority is lost
*   **Then** the old school's partition is locked with that reason, even when nothing was stored
*   **And** the new school's partition is untouched

#### Scenario: A refusal that names a revocation is recorded under any status
*Acceptance criteria:* FR-031-AC-9

*Device tests: `pull_projection_revocation_test.dart`, the "a capacity refusal labelling" titles and "a pull or renewal refusal that labels a revoked lease locks under any status".*

*   **Given** a request out for a partition
*   **When** it is refused under a non-locking status with a label reporting an ended lease or scope, after another writer or a school switch
*   **Then** the partition that asked is locked with that reason

#### Scenario: An expired sign-in locks nothing
*Acceptance criteria:* FR-031-AC-10

*Device tests: `pull_projection_revocation_test.dart`, the "and signing in again" titles, "after an expired token a preload keeps the copy, and the next one succeeds" and the "answered 401 after sign-out records no lock" titles.*

*   **Given** a stored copy
*   **When** a request is answered 401, or a sign-in step is owed
*   **Then** nothing is locked or removed, and the next granted request after signing in reads and writes the copy
*   **And** a 401 arriving after sign-out records nothing

---

### US-57.5 — Resolve declared conflicts without erasing evidence

#### Scenario: No generic win erases evidence and resolution is versioned
*Acceptance criteria:* BP-OFFLINE-CONFLICT-AC-001

*   **Given** a conflict with an authored and a server version
*   **When** a timestamp or server/client rule is proposed, the resolver authority is stale, two resolvers act concurrently, or a correction is made
*   **Then** no generic win erases evidence
*   **And** the result is one versioned resolution retaining both versions

#### Scenario: Noncommutative edits on two devices keep both intents
*Acceptance criteria:* BP-BLUEPRINT-0315-R01-AC-001

*   **Given** two devices edit a noncommutative aggregate
*   **When** both sync
*   **Then** timestamp ordering or server-wins cannot erase authored intent
*   **And** only an explicitly proven commutative operation may merge by its contract

#### Scenario: A roster intent replayed after revocation, migration and reordering conflicts explicitly
*Acceptance criteria:* BP-BLUEPRINT-0408-R01-AC-001, BP-BLUEPRINT-0408-R02-AC-001

*   **Given** a roster intent authored offline
*   **When** it is replayed after relationship revocation, a schema migration and reordered dependencies
*   **Then** it is rejected or marked conflict explicitly
*   **And** allowed unsynced intent is preserved

#### Scenario: An offline approval proposal never auto-commits on reconnect
*Acceptance criteria:* BP-OFFLINE-APPROVAL-DRAFT-AC-001

*   **Given** an offline approval proposal
*   **And** policy changed meanwhile
*   **When** the device reconnects
*   **Then** the proposal does not auto-commit
*   **And** no generic approval queue bypasses operation-specific authority and fresh-state review

---

### US-57.6 — Repair local state and show honest sync status

#### Scenario: Corruption, key loss and custody changes disclose the RPO and purge nothing foreign
*Acceptance criteria:* BP-OFFLINE-REPAIR-AC-001

*   **Given** a device store with corruption, a migration failure, a lost key, unsynced intent, a logout or a custody change
*   **When** the user opens repair or the app detects the problem
*   **Then** the recovery point is disclosed
*   **And** another principal's data is never purged or sent silently

#### Scenario: 409, 401, timeout and exhausted retries keep the intent visible
*Acceptance criteria:* BP-BLUEPRINT-0314-R01-AC-001

*   **Given** an unresolved intent
*   **When** the server answers 409 or 401, the call times out, or the retry budget is exhausted
*   **Then** the intent is not deleted
*   **And** it becomes visible attention with preserved work and a safe typed next action

#### Scenario: A lost device or corrupted key states the RPO and a repair path
*Acceptance criteria:* BP-BLUEPRINT-0623-FRESH021-AC-003

*   **Given** a device lost before sync, or key/schema corruption
*   **When** the user opens the app on a new or repaired install
*   **Then** the measured unsynced-data RPO is stated
*   **And** the approved lock/quarantine/repair path is offered
*   **And** recovery of lost bytes is not claimed and no previous principal partition is exposed

#### Scenario: Reachable Wi-Fi with an unreachable server is never "synchronized"
*Acceptance criteria:* BP-OFFLINE-STATUS-UX-AC-001

*   **Given** Wi-Fi is connected but NestJS is unreachable
*   **And** one unresolved conflict exists
*   **When** the status is shown
*   **And** the user requests a destructive reset
*   **Then** the status never shows synchronized
*   **And** "all changes synced" stays false while a conflict is open
*   **And** the reset warns accessibly about unsynced data loss

---

### US-57.7 — Unproven transports stay off and the whole chain is verified

#### Scenario: Installability and caching expose no unproven transports
*Acceptance criteria:* BP-OFFLINE-UNSUPPORTED-TRANSPORT-AC-001

*   **Given** an installed app with a local cache
*   **When** peer-to-peer sync, predictive private caching, guaranteed background delivery or lost-byte recovery is claimed or requested
*   **Then** none of these is exposed or promised

#### Scenario: Real mutants and two-device cases prove the offline boundaries
*Acceptance criteria:* BP-OFFLINE-VERIFICATION-AC-001

*   **Given** the offline evidence matrix with real boundary mutations
*   **When** the timestamp cursor, missing partitions, discard-on-conflict and duplicate operation identity are each mutated, and two-device and process-kill cases run
*   **Then** each mutant fails the matrix
*   **And** the declared RPO and recovery are preserved in the controlled cases
*   **And** the matrix separately covers cursor tombstones and full resync; dependency order and long disconnect; capacity pressure, schema migration, corruption and clock skew; tenant switch, logout and role, relationship or profile revocation; and indeterminate provider effects on the named low-end device envelope
*   **And** a missing result cannot be replaced by a generic two-device or process-kill PASS

---

---

## Test Coverage Map

This map has 260 rows: each of the 52 PRODUCT_SPEC acceptance-criterion entries (ac_map) appears once per graph task D1..D5, exactly matching `features/anchors/BPB-API-SYNC.json`. D1 rows are `SPEC-CASE requirement-trace` (specification task). D2 rows are policy-helper cases, D3 rows are service/domain cases, D4 rows are controller/DTO or surface cases, D5 rows are acceptance cases. "Case status" says whether the named case already exists in the live repository ("existing case") or must be written ("new case, declared file" = added to an already declared spec file; "new case, new file" = the file itself is new and listed under `new_paths`). No test in the live repository was found that fully proves a criterion unless a row says "existing case".

| Scenario | Task | Requirement | AC | Executable anchor | Case status |
|----------|------|-------------|----|-------------------|-------------|
| An offline approval proposal never auto-commits on reconnect | D1 | `BP-OFFLINE-APPROVAL-DRAFT-001` | `BP-OFFLINE-APPROVAL-DRAFT-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| No generic win erases evidence and resolution is versioned | D1 | `BP-OFFLINE-CONFLICT-001` | `BP-OFFLINE-CONFLICT-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| A drafted grade conflicts with a changed server assignment and never publishes | D1 | `BP-OFFLINE-CONFLICT-001` | `BP-BLUEPRINT-0185-R03-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| A changed role or roster yields a typed outcome before any effect | D1 | `BP-OFFLINE-CONFLICT-001` | `BP-BLUEPRINT-0313-R02-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Noncommutative edits on two devices keep both intents | D1 | `BP-OFFLINE-CONFLICT-001` | `BP-BLUEPRINT-0315-R01-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| A roster intent replayed after revocation, migration and reordering conflicts explicitly | D1 | `BP-OFFLINE-CONFLICT-001` | `BP-BLUEPRINT-0408-R01-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| A custody change after local save shows the retained intent or an explicit recovery | D1 | `BP-OFFLINE-CONFLICT-001` | `BP-BLUEPRINT-0483-R02-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| A retained encrypted report shows its as-of identity and expires | D1 | `BP-OFFLINE-DOCUMENT-CUSTODY-001` | `BP-OFFLINE-DOCUMENT-CUSTODY-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Foreground resume reconciles when background work is disabled | D1 | `BP-OFFLINE-FOREGROUND-RECOVERY-001` | `BP-OFFLINE-FOREGROUND-RECOVERY-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| One visible intent survives process death and duplicate gestures | D1 | `BP-OFFLINE-INTENT-001` | `BP-OFFLINE-INTENT-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| An unreachable backend keeps the intent pending until foreground recovery | D1 | `BP-OFFLINE-INTENT-001` | `BP-BLUEPRINT-0018-R01-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Arbitrary table names, credentials and unsupported payloads are refused before saving | D1 | `BP-OFFLINE-INTENT-001` | `BP-BLUEPRINT-0070-R01-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| A drafted grade conflicts with a changed server assignment and never publishes | D1 | `BP-OFFLINE-INTENT-001` | `BP-BLUEPRINT-0185-R02-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| An installable surface without an admitted journey queues nothing | D1 | `BP-OFFLINE-INTENT-001` | `BP-BLUEPRINT-0303-R02-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Profile switches never reveal a prior principal and key loss is declared | D1 | `BP-OFFLINE-INTENT-001` | `BP-BLUEPRINT-0310-R02-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| A generated command keeps identity across restart | D1 | `BP-OFFLINE-INTENT-001` | `BP-BLUEPRINT-0312-R01-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| A replayed local message yields one append or a visible rejection | D1 | `BP-OFFLINE-INTENT-001` | `BP-BLUEPRINT-0318-R02-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| A mixed batch gets a typed result per item and no credential in the payload | D1 | `BP-OFFLINE-INTENT-001` | `BP-BLUEPRINT-0407-R01-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| A custody change after local save shows the retained intent or an explicit recovery | D1 | `BP-OFFLINE-INTENT-001` | `BP-BLUEPRINT-0483-R01-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Revocation or lease expiry locks cached content immediately | D1 | `BP-OFFLINE-INTENT-001` | `BP-BLUEPRINT-0673-R02-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| A new route or command without a descriptor cannot enable offline | D1 | `BP-OFFLINE-JOURNEY-ADMISSION-001` | `BP-OFFLINE-JOURNEY-ADMISSION-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Unavailable and stale datasets are labelled, never complete | D1 | `BP-OFFLINE-PRELOAD-001` | `BP-OFFLINE-PRELOAD-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| An installable surface without an admitted journey queues nothing | D1 | `BP-OFFLINE-PRELOAD-001` | `BP-BLUEPRINT-0303-R01-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| An incomplete descriptor blocks preload and queue activation | D1 | `BP-OFFLINE-PRELOAD-001` | `BP-BLUEPRINT-0308-R01-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Profile switches never reveal a prior principal and key loss is declared | D1 | `BP-OFFLINE-PRELOAD-001` | `BP-BLUEPRINT-0310-R01-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Revocation or lease expiry locks cached content immediately | D1 | `BP-OFFLINE-PRELOAD-001` | `BP-BLUEPRINT-0673-R01-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| A service worker never caches signed private URLs or generic mutations | D1 | `BP-OFFLINE-PRELOAD-001` | `BP-BLUEPRINT-0674-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Tombstone, order, crash, tamper, gap and revocation cannot skip or cross partitions | D1 | `BP-OFFLINE-PULL-001` | `BP-OFFLINE-PULL-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| A principal or school switch mid-pull fences the old partition | D1 | `BP-OFFLINE-PULL-001` | `BP-BLUEPRINT-0069-R01-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| A crash mid-tombstone page keeps the old cursor | D1 | `BP-OFFLINE-PULL-001` | `BP-BLUEPRINT-0311-R01-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| A cached timetable shows its observation time and locks on revocation | D1 | `BP-OFFLINE-PULL-001` | `BP-BLUEPRINT-0322-R02-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Another school's cursor is denied and a gap demands a bounded full resync | D1 | `BP-OFFLINE-PULL-001` | `BP-BLUEPRINT-0406-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Generic table mutation and foreign cursor are denied and the loss RPO stays explicit | D1 | `BP-OFFLINE-PULL-001` | `BP-BLUEPRINT-0484-R01-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Corruption, key loss and custody changes disclose the RPO and purge nothing foreign | D1 | `BP-OFFLINE-REPAIR-001` | `BP-OFFLINE-REPAIR-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| An incomplete descriptor blocks preload and queue activation | D1 | `BP-OFFLINE-REPAIR-001` | `BP-BLUEPRINT-0308-R02-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| 409, 401, timeout and exhausted retries keep the intent visible | D1 | `BP-OFFLINE-REPAIR-001` | `BP-BLUEPRINT-0314-R01-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| A roster intent replayed after revocation, migration and reordering conflicts explicitly | D1 | `BP-OFFLINE-REPAIR-001` | `BP-BLUEPRINT-0408-R02-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| A custody change after local save shows the retained intent or an explicit recovery | D1 | `BP-OFFLINE-REPAIR-001` | `BP-BLUEPRINT-0483-R03-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| A lost device or corrupted key states the RPO and a repair path | D1 | `BP-OFFLINE-REPAIR-001` | `BP-BLUEPRINT-0623-FRESH021-AC-003` | `SPEC-CASE requirement-trace` | spec trace |
| Crash, lost response and authorization change never create a second effect | D1 | `BP-OFFLINE-SEND-001` | `BP-OFFLINE-SEND-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| An unreachable backend keeps the intent pending until foreground recovery | D1 | `BP-OFFLINE-SEND-001` | `BP-BLUEPRINT-0018-R02-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Arbitrary table names, credentials and unsupported payloads are refused before saving | D1 | `BP-OFFLINE-SEND-001` | `BP-BLUEPRINT-0070-R02-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| An installable surface without an admitted journey queues nothing | D1 | `BP-OFFLINE-SEND-001` | `BP-BLUEPRINT-0303-R03-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| A changed role or roster yields a typed outcome before any effect | D1 | `BP-OFFLINE-SEND-001` | `BP-BLUEPRINT-0313-R01-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| An uncertain effect stays indeterminate until authenticated status resolves it | D1 | `BP-OFFLINE-SEND-001` | `BP-BLUEPRINT-0320-R01-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| A mixed batch gets a typed result per item and no credential in the payload | D1 | `BP-OFFLINE-SEND-001` | `BP-BLUEPRINT-0407-R02-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Generic table mutation and foreign cursor are denied and the loss RPO stays explicit | D1 | `BP-OFFLINE-SEND-001` | `BP-BLUEPRINT-0484-R02-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| A log authored under limits yields one intent and duplicate sync adds no work evidence | D1 | `BP-OFFLINE-SEND-001` | `BP-BLUEPRINT-0623-FRESH021-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Reachable Wi-Fi with an unreachable server is never "synchronized" | D1 | `BP-OFFLINE-STATUS-UX-001` | `BP-OFFLINE-STATUS-UX-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Structured stores survive restart and the service worker never serves private responses | D1 | `BP-OFFLINE-STORAGE-ARCHITECTURE-001` | `BP-OFFLINE-STORAGE-ARCHITECTURE-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Installability and caching expose no unproven transports | D1 | `BP-OFFLINE-UNSUPPORTED-TRANSPORT-001` | `BP-OFFLINE-UNSUPPORTED-TRANSPORT-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Real mutants and two-device cases prove the offline boundaries | D1 | `BP-OFFLINE-VERIFICATION-001` | `BP-OFFLINE-VERIFICATION-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| An offline approval proposal never auto-commits on reconnect | D2 | `BP-OFFLINE-APPROVAL-DRAFT-001` | `BP-OFFLINE-APPROVAL-DRAFT-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-OFFLINE-APPROVAL-DRAFT-AC-001: An offline approval proposal never auto-commits on reconnect` | new case, new file |
| No generic win erases evidence and resolution is versioned | D2 | `BP-OFFLINE-CONFLICT-001` | `BP-OFFLINE-CONFLICT-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-OFFLINE-CONFLICT-AC-001: No generic win erases evidence and resolution is versioned` | new case, new file |
| A drafted grade conflicts with a changed server assignment and never publishes | D2 | `BP-OFFLINE-CONFLICT-001` | `BP-BLUEPRINT-0185-R03-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-BLUEPRINT-0185-R03-AC-001: A drafted grade conflicts with a changed server assignment and never publishes` | new case, new file |
| A changed role or roster yields a typed outcome before any effect | D2 | `BP-OFFLINE-CONFLICT-001` | `BP-BLUEPRINT-0313-R02-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-BLUEPRINT-0313-R02-AC-001: A changed role or roster yields a typed outcome before any effect` | new case, new file |
| Noncommutative edits on two devices keep both intents | D2 | `BP-OFFLINE-CONFLICT-001` | `BP-BLUEPRINT-0315-R01-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-BLUEPRINT-0315-R01-AC-001: Noncommutative edits on two devices keep both intents` | new case, new file |
| A roster intent replayed after revocation, migration and reordering conflicts explicitly | D2 | `BP-OFFLINE-CONFLICT-001` | `BP-BLUEPRINT-0408-R01-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-BLUEPRINT-0408-R01-AC-001: A roster intent replayed after revocation, migration and reordering conflicts explicitly` | new case, new file |
| A custody change after local save shows the retained intent or an explicit recovery | D2 | `BP-OFFLINE-CONFLICT-001` | `BP-BLUEPRINT-0483-R02-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-BLUEPRINT-0483-R02-AC-001: A custody change after local save shows the retained intent or an explicit recovery` | new case, new file |
| A retained encrypted report shows its as-of identity and expires | D2 | `BP-OFFLINE-DOCUMENT-CUSTODY-001` | `BP-OFFLINE-DOCUMENT-CUSTODY-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-OFFLINE-DOCUMENT-CUSTODY-AC-001: A retained encrypted report shows its as-of identity and expires` | new case, new file |
| Foreground resume reconciles when background work is disabled | D2 | `BP-OFFLINE-FOREGROUND-RECOVERY-001` | `BP-OFFLINE-FOREGROUND-RECOVERY-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-OFFLINE-FOREGROUND-RECOVERY-AC-001: Foreground resume reconciles when background work is disabled` | new case, new file |
| One visible intent survives process death and duplicate gestures | D2 | `BP-OFFLINE-INTENT-001` | `BP-OFFLINE-INTENT-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-OFFLINE-INTENT-AC-001: One visible intent survives process death and duplicate gestures` | new case, new file |
| An unreachable backend keeps the intent pending until foreground recovery | D2 | `BP-OFFLINE-INTENT-001` | `BP-BLUEPRINT-0018-R01-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-BLUEPRINT-0018-R01-AC-001: An unreachable backend keeps the intent pending until foreground recovery` | new case, new file |
| Arbitrary table names, credentials and unsupported payloads are refused before saving | D2 | `BP-OFFLINE-INTENT-001` | `BP-BLUEPRINT-0070-R01-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-BLUEPRINT-0070-R01-AC-001: Arbitrary table names, credentials and unsupported payloads are refused before saving` | new case, new file |
| A drafted grade conflicts with a changed server assignment and never publishes | D2 | `BP-OFFLINE-INTENT-001` | `BP-BLUEPRINT-0185-R02-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-BLUEPRINT-0185-R02-AC-001: A drafted grade conflicts with a changed server assignment and never publishes` | new case, new file |
| An installable surface without an admitted journey queues nothing | D2 | `BP-OFFLINE-INTENT-001` | `BP-BLUEPRINT-0303-R02-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-BLUEPRINT-0303-R02-AC-001: An installable surface without an admitted journey queues nothing` | new case, new file |
| Profile switches never reveal a prior principal and key loss is declared | D2 | `BP-OFFLINE-INTENT-001` | `BP-BLUEPRINT-0310-R02-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-BLUEPRINT-0310-R02-AC-001: Profile switches never reveal a prior principal and key loss is declared` | new case, new file |
| A generated command keeps identity across restart | D2 | `BP-OFFLINE-INTENT-001` | `BP-BLUEPRINT-0312-R01-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-BLUEPRINT-0312-R01-AC-001: A generated command keeps identity across restart` | new case, new file |
| A replayed local message yields one append or a visible rejection | D2 | `BP-OFFLINE-INTENT-001` | `BP-BLUEPRINT-0318-R02-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-BLUEPRINT-0318-R02-AC-001: A replayed local message yields one append or a visible rejection` | new case, new file |
| A mixed batch gets a typed result per item and no credential in the payload | D2 | `BP-OFFLINE-INTENT-001` | `BP-BLUEPRINT-0407-R01-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-BLUEPRINT-0407-R01-AC-001: A mixed batch gets a typed result per item and no credential in the payload` | new case, new file |
| A custody change after local save shows the retained intent or an explicit recovery | D2 | `BP-OFFLINE-INTENT-001` | `BP-BLUEPRINT-0483-R01-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-BLUEPRINT-0483-R01-AC-001: A custody change after local save shows the retained intent or an explicit recovery` | new case, new file |
| Revocation or lease expiry locks cached content immediately | D2 | `BP-OFFLINE-INTENT-001` | `BP-BLUEPRINT-0673-R02-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-BLUEPRINT-0673-R02-AC-001: Revocation or lease expiry locks cached content immediately` | new case, new file |
| A new route or command without a descriptor cannot enable offline | D2 | `BP-OFFLINE-JOURNEY-ADMISSION-001` | `BP-OFFLINE-JOURNEY-ADMISSION-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-OFFLINE-JOURNEY-ADMISSION-AC-001: A new route or command without a descriptor cannot enable offline` | new case, new file |
| Unavailable and stale datasets are labelled, never complete | D2 | `BP-OFFLINE-PRELOAD-001` | `BP-OFFLINE-PRELOAD-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-OFFLINE-PRELOAD-AC-001: Unavailable and stale datasets are labelled, never complete` | new case, new file |
| An installable surface without an admitted journey queues nothing | D2 | `BP-OFFLINE-PRELOAD-001` | `BP-BLUEPRINT-0303-R01-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-BLUEPRINT-0303-R01-AC-001: An installable surface without an admitted journey queues nothing` | new case, new file |
| An incomplete descriptor blocks preload and queue activation | D2 | `BP-OFFLINE-PRELOAD-001` | `BP-BLUEPRINT-0308-R01-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-BLUEPRINT-0308-R01-AC-001: An incomplete descriptor blocks preload and queue activation` | new case, new file |
| Profile switches never reveal a prior principal and key loss is declared | D2 | `BP-OFFLINE-PRELOAD-001` | `BP-BLUEPRINT-0310-R01-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-BLUEPRINT-0310-R01-AC-001: Profile switches never reveal a prior principal and key loss is declared` | new case, new file |
| Revocation or lease expiry locks cached content immediately | D2 | `BP-OFFLINE-PRELOAD-001` | `BP-BLUEPRINT-0673-R01-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-BLUEPRINT-0673-R01-AC-001: Revocation or lease expiry locks cached content immediately` | new case, new file |
| A service worker never caches signed private URLs or generic mutations | D2 | `BP-OFFLINE-PRELOAD-001` | `BP-BLUEPRINT-0674-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-BLUEPRINT-0674-AC-001: A service worker never caches signed private URLs or generic mutations` | new case, new file |
| Tombstone, order, crash, tamper, gap and revocation cannot skip or cross partitions | D2 | `BP-OFFLINE-PULL-001` | `BP-OFFLINE-PULL-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-OFFLINE-PULL-AC-001: Tombstone, order, crash, tamper, gap and revocation cannot skip or cross partitions` | new case, new file |
| A principal or school switch mid-pull fences the old partition | D2 | `BP-OFFLINE-PULL-001` | `BP-BLUEPRINT-0069-R01-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-BLUEPRINT-0069-R01-AC-001: A principal or school switch mid-pull fences the old partition` | new case, new file |
| A crash mid-tombstone page keeps the old cursor | D2 | `BP-OFFLINE-PULL-001` | `BP-BLUEPRINT-0311-R01-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-BLUEPRINT-0311-R01-AC-001: A crash mid-tombstone page keeps the old cursor` | new case, new file |
| A cached timetable shows its observation time and locks on revocation | D2 | `BP-OFFLINE-PULL-001` | `BP-BLUEPRINT-0322-R02-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-BLUEPRINT-0322-R02-AC-001: A cached timetable shows its observation time and locks on revocation` | new case, new file |
| Another school's cursor is denied and a gap demands a bounded full resync | D2 | `BP-OFFLINE-PULL-001` | `BP-BLUEPRINT-0406-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-BLUEPRINT-0406-AC-001: Another school's cursor is denied and a gap demands a bounded full resync` | new case, new file |
| Generic table mutation and foreign cursor are denied and the loss RPO stays explicit | D2 | `BP-OFFLINE-PULL-001` | `BP-BLUEPRINT-0484-R01-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-BLUEPRINT-0484-R01-AC-001: Generic table mutation and foreign cursor are denied and the loss RPO stays explicit` | new case, new file |
| Corruption, key loss and custody changes disclose the RPO and purge nothing foreign | D2 | `BP-OFFLINE-REPAIR-001` | `BP-OFFLINE-REPAIR-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-OFFLINE-REPAIR-AC-001: Corruption, key loss and custody changes disclose the RPO and purge nothing foreign` | new case, new file |
| An incomplete descriptor blocks preload and queue activation | D2 | `BP-OFFLINE-REPAIR-001` | `BP-BLUEPRINT-0308-R02-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-BLUEPRINT-0308-R02-AC-001: An incomplete descriptor blocks preload and queue activation` | new case, new file |
| 409, 401, timeout and exhausted retries keep the intent visible | D2 | `BP-OFFLINE-REPAIR-001` | `BP-BLUEPRINT-0314-R01-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-BLUEPRINT-0314-R01-AC-001: 409, 401, timeout and exhausted retries keep the intent visible` | new case, new file |
| A roster intent replayed after revocation, migration and reordering conflicts explicitly | D2 | `BP-OFFLINE-REPAIR-001` | `BP-BLUEPRINT-0408-R02-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-BLUEPRINT-0408-R02-AC-001: A roster intent replayed after revocation, migration and reordering conflicts explicitly` | new case, new file |
| A custody change after local save shows the retained intent or an explicit recovery | D2 | `BP-OFFLINE-REPAIR-001` | `BP-BLUEPRINT-0483-R03-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-BLUEPRINT-0483-R03-AC-001: A custody change after local save shows the retained intent or an explicit recovery` | new case, new file |
| A lost device or corrupted key states the RPO and a repair path | D2 | `BP-OFFLINE-REPAIR-001` | `BP-BLUEPRINT-0623-FRESH021-AC-003` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-BLUEPRINT-0623-FRESH021-AC-003: A lost device or corrupted key states the RPO and a repair path` | new case, new file |
| Crash, lost response and authorization change never create a second effect | D2 | `BP-OFFLINE-SEND-001` | `BP-OFFLINE-SEND-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-OFFLINE-SEND-AC-001: Crash, lost response and authorization change never create a second effect` | new case, new file |
| An unreachable backend keeps the intent pending until foreground recovery | D2 | `BP-OFFLINE-SEND-001` | `BP-BLUEPRINT-0018-R02-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-BLUEPRINT-0018-R02-AC-001: An unreachable backend keeps the intent pending until foreground recovery` | new case, new file |
| Arbitrary table names, credentials and unsupported payloads are refused before saving | D2 | `BP-OFFLINE-SEND-001` | `BP-BLUEPRINT-0070-R02-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-BLUEPRINT-0070-R02-AC-001: Arbitrary table names, credentials and unsupported payloads are refused before saving` | new case, new file |
| An installable surface without an admitted journey queues nothing | D2 | `BP-OFFLINE-SEND-001` | `BP-BLUEPRINT-0303-R03-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-BLUEPRINT-0303-R03-AC-001: An installable surface without an admitted journey queues nothing` | new case, new file |
| A changed role or roster yields a typed outcome before any effect | D2 | `BP-OFFLINE-SEND-001` | `BP-BLUEPRINT-0313-R01-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-BLUEPRINT-0313-R01-AC-001: A changed role or roster yields a typed outcome before any effect` | new case, new file |
| An uncertain effect stays indeterminate until authenticated status resolves it | D2 | `BP-OFFLINE-SEND-001` | `BP-BLUEPRINT-0320-R01-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-BLUEPRINT-0320-R01-AC-001: An uncertain effect stays indeterminate until authenticated status resolves it` | new case, new file |
| A mixed batch gets a typed result per item and no credential in the payload | D2 | `BP-OFFLINE-SEND-001` | `BP-BLUEPRINT-0407-R02-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-BLUEPRINT-0407-R02-AC-001: A mixed batch gets a typed result per item and no credential in the payload` | new case, new file |
| Generic table mutation and foreign cursor are denied and the loss RPO stays explicit | D2 | `BP-OFFLINE-SEND-001` | `BP-BLUEPRINT-0484-R02-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-BLUEPRINT-0484-R02-AC-001: Generic table mutation and foreign cursor are denied and the loss RPO stays explicit` | new case, new file |
| A log authored under limits yields one intent and duplicate sync adds no work evidence | D2 | `BP-OFFLINE-SEND-001` | `BP-BLUEPRINT-0623-FRESH021-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-BLUEPRINT-0623-FRESH021-AC-001: A log authored under limits yields one intent and duplicate sync adds no work evidence` | new case, new file |
| Reachable Wi-Fi with an unreachable server is never "synchronized" | D2 | `BP-OFFLINE-STATUS-UX-001` | `BP-OFFLINE-STATUS-UX-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-OFFLINE-STATUS-UX-AC-001: Reachable Wi-Fi with an unreachable server is never "synchronized"` | new case, new file |
| Structured stores survive restart and the service worker never serves private responses | D2 | `BP-OFFLINE-STORAGE-ARCHITECTURE-001` | `BP-OFFLINE-STORAGE-ARCHITECTURE-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-OFFLINE-STORAGE-ARCHITECTURE-AC-001: Structured stores survive restart and the service worker never serves private responses` | new case, new file |
| Installability and caching expose no unproven transports | D2 | `BP-OFFLINE-UNSUPPORTED-TRANSPORT-001` | `BP-OFFLINE-UNSUPPORTED-TRANSPORT-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-OFFLINE-UNSUPPORTED-TRANSPORT-AC-001: Installability and caching expose no unproven transports` | new case, new file |
| Real mutants and two-device cases prove the offline boundaries | D2 | `BP-OFFLINE-VERIFICATION-001` | `BP-OFFLINE-VERIFICATION-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-policy-helper.spec.ts::graph api-sync policy BP-OFFLINE-VERIFICATION-AC-001: Real mutants and two-device cases prove the offline boundaries` | new case, new file |
| An offline approval proposal never auto-commits on reconnect | D3 | `BP-OFFLINE-APPROVAL-DRAFT-001` | `BP-OFFLINE-APPROVAL-DRAFT-AC-001` | `JEST-CASE backend/src/sync/sync-upsert-authz.spec.ts::BP-OFFLINE-APPROVAL-DRAFT-001 BP-OFFLINE-APPROVAL-DRAFT-AC-001: An offline approval proposal never auto-commits on reconnect` | new case, declared file |
| No generic win erases evidence and resolution is versioned | D3 | `BP-OFFLINE-CONFLICT-001` | `BP-OFFLINE-CONFLICT-AC-001` | `JEST-CASE backend/src/sync/sync-conflict-read.service.spec.ts::BP-OFFLINE-CONFLICT-001 BP-OFFLINE-CONFLICT-AC-001: No generic win erases evidence and resolution is versioned` | new case, declared file |
| A drafted grade conflicts with a changed server assignment and never publishes | D3 | `BP-OFFLINE-CONFLICT-001` | `BP-BLUEPRINT-0185-R03-AC-001` | `JEST-CASE backend/src/sync/sync-conflict-read.service.spec.ts::BP-OFFLINE-CONFLICT-001 BP-BLUEPRINT-0185-R03-AC-001: A drafted grade conflicts with a changed server assignment and never publishes` | new case, declared file |
| A changed role or roster yields a typed outcome before any effect | D3 | `BP-OFFLINE-CONFLICT-001` | `BP-BLUEPRINT-0313-R02-AC-001` | `JEST-CASE backend/src/sync/sync-conflict-read.service.spec.ts::BP-OFFLINE-CONFLICT-001 BP-BLUEPRINT-0313-R02-AC-001: A changed role or roster yields a typed outcome before any effect` | new case, declared file |
| Noncommutative edits on two devices keep both intents | D3 | `BP-OFFLINE-CONFLICT-001` | `BP-BLUEPRINT-0315-R01-AC-001` | `JEST-CASE backend/src/sync/sync-conflict-read.service.spec.ts::BP-OFFLINE-CONFLICT-001 BP-BLUEPRINT-0315-R01-AC-001: Noncommutative edits on two devices keep both intents` | new case, declared file |
| A roster intent replayed after revocation, migration and reordering conflicts explicitly | D3 | `BP-OFFLINE-CONFLICT-001` | `BP-BLUEPRINT-0408-R01-AC-001` | `JEST-CASE backend/src/sync/sync-conflict-read.service.spec.ts::BP-OFFLINE-CONFLICT-001 BP-BLUEPRINT-0408-R01-AC-001: A roster intent replayed after revocation, migration and reordering conflicts explicitly` | new case, declared file |
| A custody change after local save shows the retained intent or an explicit recovery | D3 | `BP-OFFLINE-CONFLICT-001` | `BP-BLUEPRINT-0483-R02-AC-001` | `JEST-CASE backend/src/sync/sync-conflict-read.service.spec.ts::BP-OFFLINE-CONFLICT-001 BP-BLUEPRINT-0483-R02-AC-001: A custody change after local save shows the retained intent or an explicit recovery` | new case, declared file |
| A retained encrypted report shows its as-of identity and expires | D3 | `BP-OFFLINE-DOCUMENT-CUSTODY-001` | `BP-OFFLINE-DOCUMENT-CUSTODY-AC-001` | `JEST-CASE backend/src/offline/offline-preload.service.spec.ts::BP-OFFLINE-DOCUMENT-CUSTODY-001 BP-OFFLINE-DOCUMENT-CUSTODY-AC-001: A retained encrypted report shows its as-of identity and expires` | new case, declared file |
| Foreground resume reconciles when background work is disabled | D3 | `BP-OFFLINE-FOREGROUND-RECOVERY-001` | `BP-OFFLINE-FOREGROUND-RECOVERY-AC-001` | `JEST-CASE backend/src/sync/sync-helper.service.spec.ts::BP-OFFLINE-FOREGROUND-RECOVERY-001 BP-OFFLINE-FOREGROUND-RECOVERY-AC-001: Foreground resume reconciles when background work is disabled` | new case, declared file |
| One visible intent survives process death and duplicate gestures | D3 | `BP-OFFLINE-INTENT-001` | `BP-OFFLINE-INTENT-AC-001` | `JEST-CASE backend/src/sync/sync-upsert.service.spec.ts::BP-OFFLINE-INTENT-001 BP-OFFLINE-INTENT-AC-001: One visible intent survives process death and duplicate gestures` | new case, declared file |
| An unreachable backend keeps the intent pending until foreground recovery | D3 | `BP-OFFLINE-INTENT-001` | `BP-BLUEPRINT-0018-R01-AC-001` | `JEST-CASE backend/src/sync/sync-upsert.service.spec.ts::BP-OFFLINE-INTENT-001 BP-BLUEPRINT-0018-R01-AC-001: An unreachable backend keeps the intent pending until foreground recovery` | new case, declared file |
| Arbitrary table names, credentials and unsupported payloads are refused before saving | D3 | `BP-OFFLINE-INTENT-001` | `BP-BLUEPRINT-0070-R01-AC-001` | `JEST-CASE backend/src/sync/sync-upsert.service.spec.ts::BP-OFFLINE-INTENT-001 BP-BLUEPRINT-0070-R01-AC-001: Arbitrary table names, credentials and unsupported payloads are refused before saving` | new case, declared file |
| A drafted grade conflicts with a changed server assignment and never publishes | D3 | `BP-OFFLINE-INTENT-001` | `BP-BLUEPRINT-0185-R02-AC-001` | `JEST-CASE backend/src/sync/sync-upsert.service.spec.ts::BP-OFFLINE-INTENT-001 BP-BLUEPRINT-0185-R02-AC-001: A drafted grade conflicts with a changed server assignment and never publishes` | new case, declared file |
| An installable surface without an admitted journey queues nothing | D3 | `BP-OFFLINE-INTENT-001` | `BP-BLUEPRINT-0303-R02-AC-001` | `JEST-CASE backend/src/sync/sync-upsert.service.spec.ts::BP-OFFLINE-INTENT-001 BP-BLUEPRINT-0303-R02-AC-001: An installable surface without an admitted journey queues nothing` | new case, declared file |
| Profile switches never reveal a prior principal and key loss is declared | D3 | `BP-OFFLINE-INTENT-001` | `BP-BLUEPRINT-0310-R02-AC-001` | `JEST-CASE backend/src/sync/sync-upsert.service.spec.ts::BP-OFFLINE-INTENT-001 BP-BLUEPRINT-0310-R02-AC-001: Profile switches never reveal a prior principal and key loss is declared` | new case, declared file |
| A generated command keeps identity across restart | D3 | `BP-OFFLINE-INTENT-001` | `BP-BLUEPRINT-0312-R01-AC-001` | `JEST-CASE backend/src/sync/sync-upsert.service.spec.ts::BP-OFFLINE-INTENT-001 BP-BLUEPRINT-0312-R01-AC-001: A generated command keeps identity across restart` | new case, declared file |
| A replayed local message yields one append or a visible rejection | D3 | `BP-OFFLINE-INTENT-001` | `BP-BLUEPRINT-0318-R02-AC-001` | `JEST-CASE backend/src/sync/sync-upsert.service.spec.ts::BP-OFFLINE-INTENT-001 BP-BLUEPRINT-0318-R02-AC-001: A replayed local message yields one append or a visible rejection` | new case, declared file |
| A mixed batch gets a typed result per item and no credential in the payload | D3 | `BP-OFFLINE-INTENT-001` | `BP-BLUEPRINT-0407-R01-AC-001` | `JEST-CASE backend/src/sync/sync-upsert.service.spec.ts::BP-OFFLINE-INTENT-001 BP-BLUEPRINT-0407-R01-AC-001: A mixed batch gets a typed result per item and no credential in the payload` | new case, declared file |
| A custody change after local save shows the retained intent or an explicit recovery | D3 | `BP-OFFLINE-INTENT-001` | `BP-BLUEPRINT-0483-R01-AC-001` | `JEST-CASE backend/src/sync/sync-upsert.service.spec.ts::BP-OFFLINE-INTENT-001 BP-BLUEPRINT-0483-R01-AC-001: A custody change after local save shows the retained intent or an explicit recovery` | new case, declared file |
| Revocation or lease expiry locks cached content immediately | D3 | `BP-OFFLINE-INTENT-001` | `BP-BLUEPRINT-0673-R02-AC-001` | `JEST-CASE backend/src/sync/sync-upsert.service.spec.ts::BP-OFFLINE-INTENT-001 BP-BLUEPRINT-0673-R02-AC-001: Revocation or lease expiry locks cached content immediately` | new case, declared file |
| A new route or command without a descriptor cannot enable offline | D3 | `BP-OFFLINE-JOURNEY-ADMISSION-001` | `BP-OFFLINE-JOURNEY-ADMISSION-AC-001` | `JEST-CASE backend/src/sync/sync-offline-authz.spec.ts::BP-OFFLINE-JOURNEY-ADMISSION-001 BP-OFFLINE-JOURNEY-ADMISSION-AC-001: A new route or command without a descriptor cannot enable offline` | new case, declared file |
| Unavailable and stale datasets are labelled, never complete | D3 | `BP-OFFLINE-PRELOAD-001` | `BP-OFFLINE-PRELOAD-AC-001` | `JEST-CASE backend/src/offline/offline-preload.service.spec.ts::BP-OFFLINE-PRELOAD-001 BP-OFFLINE-PRELOAD-AC-001: Unavailable and stale datasets are labelled, never complete` | new case, declared file |
| An installable surface without an admitted journey queues nothing | D3 | `BP-OFFLINE-PRELOAD-001` | `BP-BLUEPRINT-0303-R01-AC-001` | `JEST-CASE backend/src/offline/offline-preload.service.spec.ts::BP-OFFLINE-PRELOAD-001 BP-BLUEPRINT-0303-R01-AC-001: An installable surface without an admitted journey queues nothing` | new case, declared file |
| An incomplete descriptor blocks preload and queue activation | D3 | `BP-OFFLINE-PRELOAD-001` | `BP-BLUEPRINT-0308-R01-AC-001` | `JEST-CASE backend/src/offline/offline-preload.service.spec.ts::BP-OFFLINE-PRELOAD-001 BP-BLUEPRINT-0308-R01-AC-001: An incomplete descriptor blocks preload and queue activation` | new case, declared file |
| Profile switches never reveal a prior principal and key loss is declared | D3 | `BP-OFFLINE-PRELOAD-001` | `BP-BLUEPRINT-0310-R01-AC-001` | `JEST-CASE backend/src/offline/offline-preload.service.spec.ts::BP-OFFLINE-PRELOAD-001 BP-BLUEPRINT-0310-R01-AC-001: Profile switches never reveal a prior principal and key loss is declared` | new case, declared file |
| Revocation or lease expiry locks cached content immediately | D3 | `BP-OFFLINE-PRELOAD-001` | `BP-BLUEPRINT-0673-R01-AC-001` | `JEST-CASE backend/src/offline/offline-preload.service.spec.ts::BP-OFFLINE-PRELOAD-001 BP-BLUEPRINT-0673-R01-AC-001: Revocation or lease expiry locks cached content immediately` | new case, declared file |
| A service worker never caches signed private URLs or generic mutations | D3 | `BP-OFFLINE-PRELOAD-001` | `BP-BLUEPRINT-0674-AC-001` | `JEST-CASE backend/src/offline/offline-preload.service.spec.ts::BP-OFFLINE-PRELOAD-001 BP-BLUEPRINT-0674-AC-001: A service worker never caches signed private URLs or generic mutations` | new case, declared file |
| Tombstone, order, crash, tamper, gap and revocation cannot skip or cross partitions | D3 | `BP-OFFLINE-PULL-001` | `BP-OFFLINE-PULL-AC-001` | `JEST-CASE backend/src/sync/sync-helper.service.spec.ts::BP-OFFLINE-PULL-001 BP-OFFLINE-PULL-AC-001: Tombstone, order, crash, tamper, gap and revocation cannot skip or cross partitions` | new case, declared file |
| A principal or school switch mid-pull fences the old partition | D3 | `BP-OFFLINE-PULL-001` | `BP-BLUEPRINT-0069-R01-AC-001` | `JEST-CASE backend/src/sync/sync-helper.service.spec.ts::BP-OFFLINE-PULL-001 BP-BLUEPRINT-0069-R01-AC-001: A principal or school switch mid-pull fences the old partition` | new case, declared file |
| A crash mid-tombstone page keeps the old cursor | D3 | `BP-OFFLINE-PULL-001` | `BP-BLUEPRINT-0311-R01-AC-001` | `JEST-CASE backend/src/sync/sync-helper.service.spec.ts::BP-OFFLINE-PULL-001 BP-BLUEPRINT-0311-R01-AC-001: A crash mid-tombstone page keeps the old cursor` | new case, declared file |
| A cached timetable shows its observation time and locks on revocation | D3 | `BP-OFFLINE-PULL-001` | `BP-BLUEPRINT-0322-R02-AC-001` | `JEST-CASE backend/src/sync/sync-helper.service.spec.ts::BP-OFFLINE-PULL-001 BP-BLUEPRINT-0322-R02-AC-001: A cached timetable shows its observation time and locks on revocation` | new case, declared file |
| Another school's cursor is denied and a gap demands a bounded full resync | D3 | `BP-OFFLINE-PULL-001` | `BP-BLUEPRINT-0406-AC-001` | `JEST-CASE backend/src/sync/sync-helper.service.spec.ts::BP-OFFLINE-PULL-001 BP-BLUEPRINT-0406-AC-001: Another school's cursor is denied and a gap demands a bounded full resync` | new case, declared file |
| Generic table mutation and foreign cursor are denied and the loss RPO stays explicit | D3 | `BP-OFFLINE-PULL-001` | `BP-BLUEPRINT-0484-R01-AC-001` | `JEST-CASE backend/src/sync/sync-helper.service.spec.ts::BP-OFFLINE-PULL-001 BP-BLUEPRINT-0484-R01-AC-001: Generic table mutation and foreign cursor are denied and the loss RPO stays explicit` | new case, declared file |
| Corruption, key loss and custody changes disclose the RPO and purge nothing foreign | D3 | `BP-OFFLINE-REPAIR-001` | `BP-OFFLINE-REPAIR-AC-001` | `JEST-CASE backend/src/offline/offline-packs.service.spec.ts::BP-OFFLINE-REPAIR-001 BP-OFFLINE-REPAIR-AC-001: Corruption, key loss and custody changes disclose the RPO and purge nothing foreign` | new case, declared file |
| An incomplete descriptor blocks preload and queue activation | D3 | `BP-OFFLINE-REPAIR-001` | `BP-BLUEPRINT-0308-R02-AC-001` | `JEST-CASE backend/src/offline/offline-packs.service.spec.ts::BP-OFFLINE-REPAIR-001 BP-BLUEPRINT-0308-R02-AC-001: An incomplete descriptor blocks preload and queue activation` | new case, declared file |
| 409, 401, timeout and exhausted retries keep the intent visible | D3 | `BP-OFFLINE-REPAIR-001` | `BP-BLUEPRINT-0314-R01-AC-001` | `JEST-CASE backend/src/offline/offline-packs.service.spec.ts::BP-OFFLINE-REPAIR-001 BP-BLUEPRINT-0314-R01-AC-001: 409, 401, timeout and exhausted retries keep the intent visible` | new case, declared file |
| A roster intent replayed after revocation, migration and reordering conflicts explicitly | D3 | `BP-OFFLINE-REPAIR-001` | `BP-BLUEPRINT-0408-R02-AC-001` | `JEST-CASE backend/src/offline/offline-packs.service.spec.ts::BP-OFFLINE-REPAIR-001 BP-BLUEPRINT-0408-R02-AC-001: A roster intent replayed after revocation, migration and reordering conflicts explicitly` | new case, declared file |
| A custody change after local save shows the retained intent or an explicit recovery | D3 | `BP-OFFLINE-REPAIR-001` | `BP-BLUEPRINT-0483-R03-AC-001` | `JEST-CASE backend/src/offline/offline-packs.service.spec.ts::BP-OFFLINE-REPAIR-001 BP-BLUEPRINT-0483-R03-AC-001: A custody change after local save shows the retained intent or an explicit recovery` | new case, declared file |
| A lost device or corrupted key states the RPO and a repair path | D3 | `BP-OFFLINE-REPAIR-001` | `BP-BLUEPRINT-0623-FRESH021-AC-003` | `JEST-CASE backend/src/offline/offline-packs.service.spec.ts::BP-OFFLINE-REPAIR-001 BP-BLUEPRINT-0623-FRESH021-AC-003: A lost device or corrupted key states the RPO and a repair path` | new case, declared file |
| Crash, lost response and authorization change never create a second effect | D3 | `BP-OFFLINE-SEND-001` | `BP-OFFLINE-SEND-AC-001` | `JEST-CASE backend/src/sync/sync-upsert.service.spec.ts::BP-OFFLINE-SEND-001 BP-OFFLINE-SEND-AC-001: Crash, lost response and authorization change never create a second effect` | new case, declared file |
| An unreachable backend keeps the intent pending until foreground recovery | D3 | `BP-OFFLINE-SEND-001` | `BP-BLUEPRINT-0018-R02-AC-001` | `JEST-CASE backend/src/sync/sync-upsert.service.spec.ts::BP-OFFLINE-SEND-001 BP-BLUEPRINT-0018-R02-AC-001: An unreachable backend keeps the intent pending until foreground recovery` | new case, declared file |
| Arbitrary table names, credentials and unsupported payloads are refused before saving | D3 | `BP-OFFLINE-SEND-001` | `BP-BLUEPRINT-0070-R02-AC-001` | `JEST-CASE backend/src/sync/sync-upsert.service.spec.ts::BP-OFFLINE-SEND-001 BP-BLUEPRINT-0070-R02-AC-001: Arbitrary table names, credentials and unsupported payloads are refused before saving` | new case, declared file |
| An installable surface without an admitted journey queues nothing | D3 | `BP-OFFLINE-SEND-001` | `BP-BLUEPRINT-0303-R03-AC-001` | `JEST-CASE backend/src/sync/sync-upsert.service.spec.ts::BP-OFFLINE-SEND-001 BP-BLUEPRINT-0303-R03-AC-001: An installable surface without an admitted journey queues nothing` | new case, declared file |
| A changed role or roster yields a typed outcome before any effect | D3 | `BP-OFFLINE-SEND-001` | `BP-BLUEPRINT-0313-R01-AC-001` | `JEST-CASE backend/src/sync/sync-upsert.service.spec.ts::BP-OFFLINE-SEND-001 BP-BLUEPRINT-0313-R01-AC-001: A changed role or roster yields a typed outcome before any effect` | new case, declared file |
| An uncertain effect stays indeterminate until authenticated status resolves it | D3 | `BP-OFFLINE-SEND-001` | `BP-BLUEPRINT-0320-R01-AC-001` | `JEST-CASE backend/src/sync/sync-upsert.service.spec.ts::BP-OFFLINE-SEND-001 BP-BLUEPRINT-0320-R01-AC-001: An uncertain effect stays indeterminate until authenticated status resolves it` | new case, declared file |
| A mixed batch gets a typed result per item and no credential in the payload | D3 | `BP-OFFLINE-SEND-001` | `BP-BLUEPRINT-0407-R02-AC-001` | `JEST-CASE backend/src/sync/sync-upsert.service.spec.ts::BP-OFFLINE-SEND-001 BP-BLUEPRINT-0407-R02-AC-001: A mixed batch gets a typed result per item and no credential in the payload` | new case, declared file |
| Generic table mutation and foreign cursor are denied and the loss RPO stays explicit | D3 | `BP-OFFLINE-SEND-001` | `BP-BLUEPRINT-0484-R02-AC-001` | `JEST-CASE backend/src/sync/sync-upsert.service.spec.ts::BP-OFFLINE-SEND-001 BP-BLUEPRINT-0484-R02-AC-001: Generic table mutation and foreign cursor are denied and the loss RPO stays explicit` | new case, declared file |
| A log authored under limits yields one intent and duplicate sync adds no work evidence | D3 | `BP-OFFLINE-SEND-001` | `BP-BLUEPRINT-0623-FRESH021-AC-001` | `JEST-CASE backend/src/sync/sync-upsert.service.spec.ts::BP-OFFLINE-SEND-001 BP-BLUEPRINT-0623-FRESH021-AC-001: A log authored under limits yields one intent and duplicate sync adds no work evidence` | new case, declared file |
| Reachable Wi-Fi with an unreachable server is never "synchronized" | D3 | `BP-OFFLINE-STATUS-UX-001` | `BP-OFFLINE-STATUS-UX-AC-001` | `JEST-CASE backend/src/sync/sync-conflict-read.service.spec.ts::BP-OFFLINE-STATUS-UX-001 BP-OFFLINE-STATUS-UX-AC-001: Reachable Wi-Fi with an unreachable server is never "synchronized"` | new case, declared file |
| Structured stores survive restart and the service worker never serves private responses | D3 | `BP-OFFLINE-STORAGE-ARCHITECTURE-001` | `BP-OFFLINE-STORAGE-ARCHITECTURE-AC-001` | `JEST-CASE backend/src/offline/offline-packs.service.spec.ts::BP-OFFLINE-STORAGE-ARCHITECTURE-001 BP-OFFLINE-STORAGE-ARCHITECTURE-AC-001: Structured stores survive restart and the service worker never serves private responses` | new case, declared file |
| Installability and caching expose no unproven transports | D3 | `BP-OFFLINE-UNSUPPORTED-TRANSPORT-001` | `BP-OFFLINE-UNSUPPORTED-TRANSPORT-AC-001` | `JEST-CASE backend/src/sync/sync-offline-authz.spec.ts::BP-OFFLINE-UNSUPPORTED-TRANSPORT-001 BP-OFFLINE-UNSUPPORTED-TRANSPORT-AC-001: Installability and caching expose no unproven transports` | new case, declared file |
| Real mutants and two-device cases prove the offline boundaries | D3 | `BP-OFFLINE-VERIFICATION-001` | `BP-OFFLINE-VERIFICATION-AC-001` | `JEST-CASE backend/src/sync/sync-generated-contract.integration.spec.ts::BP-OFFLINE-VERIFICATION-001 BP-OFFLINE-VERIFICATION-AC-001: Real mutants and two-device cases prove the offline boundaries` | new case, declared file |
| An offline approval proposal never auto-commits on reconnect | D4 | `BP-OFFLINE-APPROVAL-DRAFT-001` | `BP-OFFLINE-APPROVAL-DRAFT-AC-001` | `JEST-CASE backend/src/sync/sync.controller.spec.ts::BP-OFFLINE-APPROVAL-DRAFT-001 BP-OFFLINE-APPROVAL-DRAFT-AC-001: An offline approval proposal never auto-commits on reconnect` | new case, declared file |
| No generic win erases evidence and resolution is versioned | D4 | `BP-OFFLINE-CONFLICT-001` | `BP-OFFLINE-CONFLICT-AC-001` | `JEST-CASE backend/src/sync/sync-record.controller.spec.ts::BP-OFFLINE-CONFLICT-001 BP-OFFLINE-CONFLICT-AC-001: No generic win erases evidence and resolution is versioned` | new case, declared file |
| A drafted grade conflicts with a changed server assignment and never publishes | D4 | `BP-OFFLINE-CONFLICT-001` | `BP-BLUEPRINT-0185-R03-AC-001` | `JEST-CASE backend/src/sync/sync-record.controller.spec.ts::BP-OFFLINE-CONFLICT-001 BP-BLUEPRINT-0185-R03-AC-001: A drafted grade conflicts with a changed server assignment and never publishes` | new case, declared file |
| A changed role or roster yields a typed outcome before any effect | D4 | `BP-OFFLINE-CONFLICT-001` | `BP-BLUEPRINT-0313-R02-AC-001` | `JEST-CASE backend/src/sync/sync-record.controller.spec.ts::BP-OFFLINE-CONFLICT-001 BP-BLUEPRINT-0313-R02-AC-001: A changed role or roster yields a typed outcome before any effect` | new case, declared file |
| Noncommutative edits on two devices keep both intents | D4 | `BP-OFFLINE-CONFLICT-001` | `BP-BLUEPRINT-0315-R01-AC-001` | `JEST-CASE backend/src/sync/sync-record.controller.spec.ts::BP-OFFLINE-CONFLICT-001 BP-BLUEPRINT-0315-R01-AC-001: Noncommutative edits on two devices keep both intents` | new case, declared file |
| A roster intent replayed after revocation, migration and reordering conflicts explicitly | D4 | `BP-OFFLINE-CONFLICT-001` | `BP-BLUEPRINT-0408-R01-AC-001` | `JEST-CASE backend/src/sync/sync-record.controller.spec.ts::BP-OFFLINE-CONFLICT-001 BP-BLUEPRINT-0408-R01-AC-001: A roster intent replayed after revocation, migration and reordering conflicts explicitly` | new case, declared file |
| A custody change after local save shows the retained intent or an explicit recovery | D4 | `BP-OFFLINE-CONFLICT-001` | `BP-BLUEPRINT-0483-R02-AC-001` | `JEST-CASE backend/src/sync/sync-record.controller.spec.ts::BP-OFFLINE-CONFLICT-001 BP-BLUEPRINT-0483-R02-AC-001: A custody change after local save shows the retained intent or an explicit recovery` | new case, declared file |
| A retained encrypted report shows its as-of identity and expires | D4 | `BP-OFFLINE-DOCUMENT-CUSTODY-001` | `BP-OFFLINE-DOCUMENT-CUSTODY-AC-001` | `JEST-CASE backend/src/offline/offline-preload.controller.spec.ts::BP-OFFLINE-DOCUMENT-CUSTODY-001 BP-OFFLINE-DOCUMENT-CUSTODY-AC-001: A retained encrypted report shows its as-of identity and expires` | new case, declared file |
| Foreground resume reconciles when background work is disabled | D4 | `BP-OFFLINE-FOREGROUND-RECOVERY-001` | `BP-OFFLINE-FOREGROUND-RECOVERY-AC-001` | `JEST-CASE backend/src/sync/sync-offline.controller.spec.ts::BP-OFFLINE-FOREGROUND-RECOVERY-001 BP-OFFLINE-FOREGROUND-RECOVERY-AC-001: Foreground resume reconciles when background work is disabled` | new case, declared file |
| One visible intent survives process death and duplicate gestures | D4 | `BP-OFFLINE-INTENT-001` | `BP-OFFLINE-INTENT-AC-001` | `JEST-CASE backend/src/sync/dto/sync-push.dto.spec.ts::BP-OFFLINE-INTENT-001 BP-OFFLINE-INTENT-AC-001: One visible intent survives process death and duplicate gestures` | new case, declared file |
| An unreachable backend keeps the intent pending until foreground recovery | D4 | `BP-OFFLINE-INTENT-001` | `BP-BLUEPRINT-0018-R01-AC-001` | `JEST-CASE backend/src/sync/dto/sync-push.dto.spec.ts::BP-OFFLINE-INTENT-001 BP-BLUEPRINT-0018-R01-AC-001: An unreachable backend keeps the intent pending until foreground recovery` | new case, declared file |
| Arbitrary table names, credentials and unsupported payloads are refused before saving | D4 | `BP-OFFLINE-INTENT-001` | `BP-BLUEPRINT-0070-R01-AC-001` | `JEST-CASE backend/src/sync/dto/sync-push.dto.spec.ts::BP-OFFLINE-INTENT-001 BP-BLUEPRINT-0070-R01-AC-001: Arbitrary table names, credentials and unsupported payloads are refused before saving` | new case, declared file |
| A drafted grade conflicts with a changed server assignment and never publishes | D4 | `BP-OFFLINE-INTENT-001` | `BP-BLUEPRINT-0185-R02-AC-001` | `JEST-CASE backend/src/sync/dto/sync-push.dto.spec.ts::BP-OFFLINE-INTENT-001 BP-BLUEPRINT-0185-R02-AC-001: A drafted grade conflicts with a changed server assignment and never publishes` | new case, declared file |
| An installable surface without an admitted journey queues nothing | D4 | `BP-OFFLINE-INTENT-001` | `BP-BLUEPRINT-0303-R02-AC-001` | `JEST-CASE backend/src/sync/dto/sync-push.dto.spec.ts::BP-OFFLINE-INTENT-001 BP-BLUEPRINT-0303-R02-AC-001: An installable surface without an admitted journey queues nothing` | new case, declared file |
| Profile switches never reveal a prior principal and key loss is declared | D4 | `BP-OFFLINE-INTENT-001` | `BP-BLUEPRINT-0310-R02-AC-001` | `JEST-CASE backend/src/sync/dto/sync-push.dto.spec.ts::BP-OFFLINE-INTENT-001 BP-BLUEPRINT-0310-R02-AC-001: Profile switches never reveal a prior principal and key loss is declared` | new case, declared file |
| A generated command keeps identity across restart | D4 | `BP-OFFLINE-INTENT-001` | `BP-BLUEPRINT-0312-R01-AC-001` | `JEST-CASE backend/src/sync/dto/sync-push.dto.spec.ts::BP-OFFLINE-INTENT-001 BP-BLUEPRINT-0312-R01-AC-001: A generated command keeps identity across restart` | new case, declared file |
| A replayed local message yields one append or a visible rejection | D4 | `BP-OFFLINE-INTENT-001` | `BP-BLUEPRINT-0318-R02-AC-001` | `JEST-CASE backend/src/sync/dto/sync-push.dto.spec.ts::BP-OFFLINE-INTENT-001 BP-BLUEPRINT-0318-R02-AC-001: A replayed local message yields one append or a visible rejection` | new case, declared file |
| A mixed batch gets a typed result per item and no credential in the payload | D4 | `BP-OFFLINE-INTENT-001` | `BP-BLUEPRINT-0407-R01-AC-001` | `JEST-CASE backend/src/sync/dto/sync-push.dto.spec.ts::BP-OFFLINE-INTENT-001 BP-BLUEPRINT-0407-R01-AC-001: A mixed batch gets a typed result per item and no credential in the payload` | new case, declared file |
| A custody change after local save shows the retained intent or an explicit recovery | D4 | `BP-OFFLINE-INTENT-001` | `BP-BLUEPRINT-0483-R01-AC-001` | `JEST-CASE backend/src/sync/dto/sync-push.dto.spec.ts::BP-OFFLINE-INTENT-001 BP-BLUEPRINT-0483-R01-AC-001: A custody change after local save shows the retained intent or an explicit recovery` | new case, declared file |
| Revocation or lease expiry locks cached content immediately | D4 | `BP-OFFLINE-INTENT-001` | `BP-BLUEPRINT-0673-R02-AC-001` | `JEST-CASE backend/src/sync/dto/sync-push.dto.spec.ts::BP-OFFLINE-INTENT-001 BP-BLUEPRINT-0673-R02-AC-001: Revocation or lease expiry locks cached content immediately` | new case, declared file |
| A new route or command without a descriptor cannot enable offline | D4 | `BP-OFFLINE-JOURNEY-ADMISSION-001` | `BP-OFFLINE-JOURNEY-ADMISSION-AC-001` | `JEST-CASE backend/src/sync/sync.controller.spec.ts::BP-OFFLINE-JOURNEY-ADMISSION-001 BP-OFFLINE-JOURNEY-ADMISSION-AC-001: A new route or command without a descriptor cannot enable offline` | new case, declared file |
| Unavailable and stale datasets are labelled, never complete | D4 | `BP-OFFLINE-PRELOAD-001` | `BP-OFFLINE-PRELOAD-AC-001` | `JEST-CASE backend/src/offline/offline-preload.controller.spec.ts::BP-OFFLINE-PRELOAD-001 BP-OFFLINE-PRELOAD-AC-001: Unavailable and stale datasets are labelled, never complete` | new case, declared file |
| An installable surface without an admitted journey queues nothing | D4 | `BP-OFFLINE-PRELOAD-001` | `BP-BLUEPRINT-0303-R01-AC-001` | `JEST-CASE backend/src/offline/offline-preload.controller.spec.ts::BP-OFFLINE-PRELOAD-001 BP-BLUEPRINT-0303-R01-AC-001: An installable surface without an admitted journey queues nothing` | new case, declared file |
| An incomplete descriptor blocks preload and queue activation | D4 | `BP-OFFLINE-PRELOAD-001` | `BP-BLUEPRINT-0308-R01-AC-001` | `JEST-CASE backend/src/offline/offline-preload.controller.spec.ts::BP-OFFLINE-PRELOAD-001 BP-BLUEPRINT-0308-R01-AC-001: An incomplete descriptor blocks preload and queue activation` | new case, declared file |
| Profile switches never reveal a prior principal and key loss is declared | D4 | `BP-OFFLINE-PRELOAD-001` | `BP-BLUEPRINT-0310-R01-AC-001` | `JEST-CASE backend/src/offline/offline-preload.controller.spec.ts::BP-OFFLINE-PRELOAD-001 BP-BLUEPRINT-0310-R01-AC-001: Profile switches never reveal a prior principal and key loss is declared` | new case, declared file |
| Revocation or lease expiry locks cached content immediately | D4 | `BP-OFFLINE-PRELOAD-001` | `BP-BLUEPRINT-0673-R01-AC-001` | `JEST-CASE backend/src/offline/offline-preload.controller.spec.ts::BP-OFFLINE-PRELOAD-001 BP-BLUEPRINT-0673-R01-AC-001: Revocation or lease expiry locks cached content immediately` | new case, declared file |
| A service worker never caches signed private URLs or generic mutations | D4 | `BP-OFFLINE-PRELOAD-001` | `BP-BLUEPRINT-0674-AC-001` | `JEST-CASE backend/src/offline/offline-preload.controller.spec.ts::BP-OFFLINE-PRELOAD-001 BP-BLUEPRINT-0674-AC-001: A service worker never caches signed private URLs or generic mutations` | new case, declared file |
| Tombstone, order, crash, tamper, gap and revocation cannot skip or cross partitions | D4 | `BP-OFFLINE-PULL-001` | `BP-OFFLINE-PULL-AC-001` | `JEST-CASE backend/src/sync/sync-offline.controller.spec.ts::BP-OFFLINE-PULL-001 BP-OFFLINE-PULL-AC-001: Tombstone, order, crash, tamper, gap and revocation cannot skip or cross partitions` | new case, declared file |
| A principal or school switch mid-pull fences the old partition | D4 | `BP-OFFLINE-PULL-001` | `BP-BLUEPRINT-0069-R01-AC-001` | `JEST-CASE backend/src/sync/sync-offline.controller.spec.ts::BP-OFFLINE-PULL-001 BP-BLUEPRINT-0069-R01-AC-001: A principal or school switch mid-pull fences the old partition` | new case, declared file |
| A crash mid-tombstone page keeps the old cursor | D4 | `BP-OFFLINE-PULL-001` | `BP-BLUEPRINT-0311-R01-AC-001` | `JEST-CASE backend/src/sync/sync-offline.controller.spec.ts::BP-OFFLINE-PULL-001 BP-BLUEPRINT-0311-R01-AC-001: A crash mid-tombstone page keeps the old cursor` | new case, declared file |
| A cached timetable shows its observation time and locks on revocation | D4 | `BP-OFFLINE-PULL-001` | `BP-BLUEPRINT-0322-R02-AC-001` | `JEST-CASE backend/src/sync/sync-offline.controller.spec.ts::BP-OFFLINE-PULL-001 BP-BLUEPRINT-0322-R02-AC-001: A cached timetable shows its observation time and locks on revocation` | new case, declared file |
| Another school's cursor is denied and a gap demands a bounded full resync | D4 | `BP-OFFLINE-PULL-001` | `BP-BLUEPRINT-0406-AC-001` | `JEST-CASE backend/src/sync/sync-offline.controller.spec.ts::BP-OFFLINE-PULL-001 BP-BLUEPRINT-0406-AC-001: Another school's cursor is denied and a gap demands a bounded full resync` | new case, declared file |
| Generic table mutation and foreign cursor are denied and the loss RPO stays explicit | D4 | `BP-OFFLINE-PULL-001` | `BP-BLUEPRINT-0484-R01-AC-001` | `JEST-CASE backend/src/sync/sync-offline.controller.spec.ts::BP-OFFLINE-PULL-001 BP-BLUEPRINT-0484-R01-AC-001: Generic table mutation and foreign cursor are denied and the loss RPO stays explicit` | new case, declared file |
| Corruption, key loss and custody changes disclose the RPO and purge nothing foreign | D4 | `BP-OFFLINE-REPAIR-001` | `BP-OFFLINE-REPAIR-AC-001` | `JEST-CASE backend/src/offline/offline.controller.spec.ts::BP-OFFLINE-REPAIR-001 BP-OFFLINE-REPAIR-AC-001: Corruption, key loss and custody changes disclose the RPO and purge nothing foreign` | new case, declared file |
| An incomplete descriptor blocks preload and queue activation | D4 | `BP-OFFLINE-REPAIR-001` | `BP-BLUEPRINT-0308-R02-AC-001` | `JEST-CASE backend/src/offline/offline.controller.spec.ts::BP-OFFLINE-REPAIR-001 BP-BLUEPRINT-0308-R02-AC-001: An incomplete descriptor blocks preload and queue activation` | new case, declared file |
| 409, 401, timeout and exhausted retries keep the intent visible | D4 | `BP-OFFLINE-REPAIR-001` | `BP-BLUEPRINT-0314-R01-AC-001` | `JEST-CASE backend/src/offline/offline.controller.spec.ts::BP-OFFLINE-REPAIR-001 BP-BLUEPRINT-0314-R01-AC-001: 409, 401, timeout and exhausted retries keep the intent visible` | new case, declared file |
| A roster intent replayed after revocation, migration and reordering conflicts explicitly | D4 | `BP-OFFLINE-REPAIR-001` | `BP-BLUEPRINT-0408-R02-AC-001` | `JEST-CASE backend/src/offline/offline.controller.spec.ts::BP-OFFLINE-REPAIR-001 BP-BLUEPRINT-0408-R02-AC-001: A roster intent replayed after revocation, migration and reordering conflicts explicitly` | new case, declared file |
| A custody change after local save shows the retained intent or an explicit recovery | D4 | `BP-OFFLINE-REPAIR-001` | `BP-BLUEPRINT-0483-R03-AC-001` | `JEST-CASE backend/src/offline/offline.controller.spec.ts::BP-OFFLINE-REPAIR-001 BP-BLUEPRINT-0483-R03-AC-001: A custody change after local save shows the retained intent or an explicit recovery` | new case, declared file |
| A lost device or corrupted key states the RPO and a repair path | D4 | `BP-OFFLINE-REPAIR-001` | `BP-BLUEPRINT-0623-FRESH021-AC-003` | `JEST-CASE backend/src/offline/offline.controller.spec.ts::BP-OFFLINE-REPAIR-001 BP-BLUEPRINT-0623-FRESH021-AC-003: A lost device or corrupted key states the RPO and a repair path` | new case, declared file |
| Crash, lost response and authorization change never create a second effect | D4 | `BP-OFFLINE-SEND-001` | `BP-OFFLINE-SEND-AC-001` | `JEST-CASE backend/src/sync/sync-record.controller.spec.ts::BP-OFFLINE-SEND-001 BP-OFFLINE-SEND-AC-001: Crash, lost response and authorization change never create a second effect` | new case, declared file |
| An unreachable backend keeps the intent pending until foreground recovery | D4 | `BP-OFFLINE-SEND-001` | `BP-BLUEPRINT-0018-R02-AC-001` | `JEST-CASE backend/src/sync/sync-record.controller.spec.ts::BP-OFFLINE-SEND-001 BP-BLUEPRINT-0018-R02-AC-001: An unreachable backend keeps the intent pending until foreground recovery` | new case, declared file |
| Arbitrary table names, credentials and unsupported payloads are refused before saving | D4 | `BP-OFFLINE-SEND-001` | `BP-BLUEPRINT-0070-R02-AC-001` | `JEST-CASE backend/src/sync/sync-record.controller.spec.ts::BP-OFFLINE-SEND-001 BP-BLUEPRINT-0070-R02-AC-001: Arbitrary table names, credentials and unsupported payloads are refused before saving` | new case, declared file |
| An installable surface without an admitted journey queues nothing | D4 | `BP-OFFLINE-SEND-001` | `BP-BLUEPRINT-0303-R03-AC-001` | `JEST-CASE backend/src/sync/sync-record.controller.spec.ts::BP-OFFLINE-SEND-001 BP-BLUEPRINT-0303-R03-AC-001: An installable surface without an admitted journey queues nothing` | new case, declared file |
| A changed role or roster yields a typed outcome before any effect | D4 | `BP-OFFLINE-SEND-001` | `BP-BLUEPRINT-0313-R01-AC-001` | `JEST-CASE backend/src/sync/sync-record.controller.spec.ts::BP-OFFLINE-SEND-001 BP-BLUEPRINT-0313-R01-AC-001: A changed role or roster yields a typed outcome before any effect` | new case, declared file |
| An uncertain effect stays indeterminate until authenticated status resolves it | D4 | `BP-OFFLINE-SEND-001` | `BP-BLUEPRINT-0320-R01-AC-001` | `JEST-CASE backend/src/sync/sync-record.controller.spec.ts::BP-OFFLINE-SEND-001 BP-BLUEPRINT-0320-R01-AC-001: An uncertain effect stays indeterminate until authenticated status resolves it` | new case, declared file |
| A mixed batch gets a typed result per item and no credential in the payload | D4 | `BP-OFFLINE-SEND-001` | `BP-BLUEPRINT-0407-R02-AC-001` | `JEST-CASE backend/src/sync/sync-record.controller.spec.ts::BP-OFFLINE-SEND-001 BP-BLUEPRINT-0407-R02-AC-001: A mixed batch gets a typed result per item and no credential in the payload` | new case, declared file |
| Generic table mutation and foreign cursor are denied and the loss RPO stays explicit | D4 | `BP-OFFLINE-SEND-001` | `BP-BLUEPRINT-0484-R02-AC-001` | `JEST-CASE backend/src/sync/sync-record.controller.spec.ts::BP-OFFLINE-SEND-001 BP-BLUEPRINT-0484-R02-AC-001: Generic table mutation and foreign cursor are denied and the loss RPO stays explicit` | new case, declared file |
| A log authored under limits yields one intent and duplicate sync adds no work evidence | D4 | `BP-OFFLINE-SEND-001` | `BP-BLUEPRINT-0623-FRESH021-AC-001` | `JEST-CASE backend/src/sync/sync-record.controller.spec.ts::BP-OFFLINE-SEND-001 BP-BLUEPRINT-0623-FRESH021-AC-001: A log authored under limits yields one intent and duplicate sync adds no work evidence` | new case, declared file |
| Reachable Wi-Fi with an unreachable server is never "synchronized" | D4 | `BP-OFFLINE-STATUS-UX-001` | `BP-OFFLINE-STATUS-UX-AC-001` | `JEST-CASE backend/src/sync/sync-offline.controller.spec.ts::BP-OFFLINE-STATUS-UX-001 BP-OFFLINE-STATUS-UX-AC-001: Reachable Wi-Fi with an unreachable server is never "synchronized"` | new case, declared file |
| Structured stores survive restart and the service worker never serves private responses | D4 | `BP-OFFLINE-STORAGE-ARCHITECTURE-001` | `BP-OFFLINE-STORAGE-ARCHITECTURE-AC-001` | `JEST-CASE backend/src/offline/offline.controller.spec.ts::BP-OFFLINE-STORAGE-ARCHITECTURE-001 BP-OFFLINE-STORAGE-ARCHITECTURE-AC-001: Structured stores survive restart and the service worker never serves private responses` | new case, declared file |
| Installability and caching expose no unproven transports | D4 | `BP-OFFLINE-UNSUPPORTED-TRANSPORT-001` | `BP-OFFLINE-UNSUPPORTED-TRANSPORT-AC-001` | `JEST-CASE backend/src/offline/offline.controller.spec.ts::BP-OFFLINE-UNSUPPORTED-TRANSPORT-001 BP-OFFLINE-UNSUPPORTED-TRANSPORT-AC-001: Installability and caching expose no unproven transports` | new case, declared file |
| Real mutants and two-device cases prove the offline boundaries | D4 | `BP-OFFLINE-VERIFICATION-001` | `BP-OFFLINE-VERIFICATION-AC-001` | `JEST-CASE backend/src/sync/sync-record.controller.spec.ts::BP-OFFLINE-VERIFICATION-001 BP-OFFLINE-VERIFICATION-AC-001: Real mutants and two-device cases prove the offline boundaries` | new case, declared file |
| An offline approval proposal never auto-commits on reconnect | D5 | `BP-OFFLINE-APPROVAL-DRAFT-001` | `BP-OFFLINE-APPROVAL-DRAFT-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-OFFLINE-APPROVAL-DRAFT-AC-001: An offline approval proposal never auto-commits on reconnect` | new case, new file |
| No generic win erases evidence and resolution is versioned | D5 | `BP-OFFLINE-CONFLICT-001` | `BP-OFFLINE-CONFLICT-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-OFFLINE-CONFLICT-AC-001: No generic win erases evidence and resolution is versioned` | new case, new file |
| A drafted grade conflicts with a changed server assignment and never publishes | D5 | `BP-OFFLINE-CONFLICT-001` | `BP-BLUEPRINT-0185-R03-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-BLUEPRINT-0185-R03-AC-001: A drafted grade conflicts with a changed server assignment and never publishes` | new case, new file |
| A changed role or roster yields a typed outcome before any effect | D5 | `BP-OFFLINE-CONFLICT-001` | `BP-BLUEPRINT-0313-R02-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-BLUEPRINT-0313-R02-AC-001: A changed role or roster yields a typed outcome before any effect` | new case, new file |
| Noncommutative edits on two devices keep both intents | D5 | `BP-OFFLINE-CONFLICT-001` | `BP-BLUEPRINT-0315-R01-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-BLUEPRINT-0315-R01-AC-001: Noncommutative edits on two devices keep both intents` | new case, new file |
| A roster intent replayed after revocation, migration and reordering conflicts explicitly | D5 | `BP-OFFLINE-CONFLICT-001` | `BP-BLUEPRINT-0408-R01-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-BLUEPRINT-0408-R01-AC-001: A roster intent replayed after revocation, migration and reordering conflicts explicitly` | new case, new file |
| A custody change after local save shows the retained intent or an explicit recovery | D5 | `BP-OFFLINE-CONFLICT-001` | `BP-BLUEPRINT-0483-R02-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-BLUEPRINT-0483-R02-AC-001: A custody change after local save shows the retained intent or an explicit recovery` | new case, new file |
| A retained encrypted report shows its as-of identity and expires | D5 | `BP-OFFLINE-DOCUMENT-CUSTODY-001` | `BP-OFFLINE-DOCUMENT-CUSTODY-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-OFFLINE-DOCUMENT-CUSTODY-AC-001: A retained encrypted report shows its as-of identity and expires` | new case, new file |
| Foreground resume reconciles when background work is disabled | D5 | `BP-OFFLINE-FOREGROUND-RECOVERY-001` | `BP-OFFLINE-FOREGROUND-RECOVERY-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-OFFLINE-FOREGROUND-RECOVERY-AC-001: Foreground resume reconciles when background work is disabled` | new case, new file |
| One visible intent survives process death and duplicate gestures | D5 | `BP-OFFLINE-INTENT-001` | `BP-OFFLINE-INTENT-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-OFFLINE-INTENT-AC-001: One visible intent survives process death and duplicate gestures` | new case, new file |
| An unreachable backend keeps the intent pending until foreground recovery | D5 | `BP-OFFLINE-INTENT-001` | `BP-BLUEPRINT-0018-R01-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-BLUEPRINT-0018-R01-AC-001: An unreachable backend keeps the intent pending until foreground recovery` | new case, new file |
| Arbitrary table names, credentials and unsupported payloads are refused before saving | D5 | `BP-OFFLINE-INTENT-001` | `BP-BLUEPRINT-0070-R01-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-BLUEPRINT-0070-R01-AC-001: Arbitrary table names, credentials and unsupported payloads are refused before saving` | new case, new file |
| A drafted grade conflicts with a changed server assignment and never publishes | D5 | `BP-OFFLINE-INTENT-001` | `BP-BLUEPRINT-0185-R02-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-BLUEPRINT-0185-R02-AC-001: A drafted grade conflicts with a changed server assignment and never publishes` | new case, new file |
| An installable surface without an admitted journey queues nothing | D5 | `BP-OFFLINE-INTENT-001` | `BP-BLUEPRINT-0303-R02-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-BLUEPRINT-0303-R02-AC-001: An installable surface without an admitted journey queues nothing` | new case, new file |
| Profile switches never reveal a prior principal and key loss is declared | D5 | `BP-OFFLINE-INTENT-001` | `BP-BLUEPRINT-0310-R02-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-BLUEPRINT-0310-R02-AC-001: Profile switches never reveal a prior principal and key loss is declared` | new case, new file |
| A generated command keeps identity across restart | D5 | `BP-OFFLINE-INTENT-001` | `BP-BLUEPRINT-0312-R01-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-BLUEPRINT-0312-R01-AC-001: A generated command keeps identity across restart` | new case, new file |
| A replayed local message yields one append or a visible rejection | D5 | `BP-OFFLINE-INTENT-001` | `BP-BLUEPRINT-0318-R02-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-BLUEPRINT-0318-R02-AC-001: A replayed local message yields one append or a visible rejection` | new case, new file |
| A mixed batch gets a typed result per item and no credential in the payload | D5 | `BP-OFFLINE-INTENT-001` | `BP-BLUEPRINT-0407-R01-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-BLUEPRINT-0407-R01-AC-001: A mixed batch gets a typed result per item and no credential in the payload` | new case, new file |
| A custody change after local save shows the retained intent or an explicit recovery | D5 | `BP-OFFLINE-INTENT-001` | `BP-BLUEPRINT-0483-R01-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-BLUEPRINT-0483-R01-AC-001: A custody change after local save shows the retained intent or an explicit recovery` | new case, new file |
| Revocation or lease expiry locks cached content immediately | D5 | `BP-OFFLINE-INTENT-001` | `BP-BLUEPRINT-0673-R02-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-BLUEPRINT-0673-R02-AC-001: Revocation or lease expiry locks cached content immediately` | new case, new file |
| A new route or command without a descriptor cannot enable offline | D5 | `BP-OFFLINE-JOURNEY-ADMISSION-001` | `BP-OFFLINE-JOURNEY-ADMISSION-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-OFFLINE-JOURNEY-ADMISSION-AC-001: A new route or command without a descriptor cannot enable offline` | new case, new file |
| Unavailable and stale datasets are labelled, never complete | D5 | `BP-OFFLINE-PRELOAD-001` | `BP-OFFLINE-PRELOAD-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-OFFLINE-PRELOAD-AC-001: Unavailable and stale datasets are labelled, never complete` | new case, new file |
| An installable surface without an admitted journey queues nothing | D5 | `BP-OFFLINE-PRELOAD-001` | `BP-BLUEPRINT-0303-R01-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-BLUEPRINT-0303-R01-AC-001: An installable surface without an admitted journey queues nothing` | new case, new file |
| An incomplete descriptor blocks preload and queue activation | D5 | `BP-OFFLINE-PRELOAD-001` | `BP-BLUEPRINT-0308-R01-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-BLUEPRINT-0308-R01-AC-001: An incomplete descriptor blocks preload and queue activation` | new case, new file |
| Profile switches never reveal a prior principal and key loss is declared | D5 | `BP-OFFLINE-PRELOAD-001` | `BP-BLUEPRINT-0310-R01-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-BLUEPRINT-0310-R01-AC-001: Profile switches never reveal a prior principal and key loss is declared` | new case, new file |
| Revocation or lease expiry locks cached content immediately | D5 | `BP-OFFLINE-PRELOAD-001` | `BP-BLUEPRINT-0673-R01-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-BLUEPRINT-0673-R01-AC-001: Revocation or lease expiry locks cached content immediately` | new case, new file |
| A service worker never caches signed private URLs or generic mutations | D5 | `BP-OFFLINE-PRELOAD-001` | `BP-BLUEPRINT-0674-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-BLUEPRINT-0674-AC-001: A service worker never caches signed private URLs or generic mutations` | new case, new file |
| Tombstone, order, crash, tamper, gap and revocation cannot skip or cross partitions | D5 | `BP-OFFLINE-PULL-001` | `BP-OFFLINE-PULL-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-OFFLINE-PULL-AC-001: Tombstone, order, crash, tamper, gap and revocation cannot skip or cross partitions` | new case, new file |
| A principal or school switch mid-pull fences the old partition | D5 | `BP-OFFLINE-PULL-001` | `BP-BLUEPRINT-0069-R01-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-BLUEPRINT-0069-R01-AC-001: A principal or school switch mid-pull fences the old partition` | new case, new file |
| A crash mid-tombstone page keeps the old cursor | D5 | `BP-OFFLINE-PULL-001` | `BP-BLUEPRINT-0311-R01-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-BLUEPRINT-0311-R01-AC-001: A crash mid-tombstone page keeps the old cursor` | new case, new file |
| A cached timetable shows its observation time and locks on revocation | D5 | `BP-OFFLINE-PULL-001` | `BP-BLUEPRINT-0322-R02-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-BLUEPRINT-0322-R02-AC-001: A cached timetable shows its observation time and locks on revocation` | new case, new file |
| Another school's cursor is denied and a gap demands a bounded full resync | D5 | `BP-OFFLINE-PULL-001` | `BP-BLUEPRINT-0406-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-BLUEPRINT-0406-AC-001: Another school's cursor is denied and a gap demands a bounded full resync` | new case, new file |
| Generic table mutation and foreign cursor are denied and the loss RPO stays explicit | D5 | `BP-OFFLINE-PULL-001` | `BP-BLUEPRINT-0484-R01-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-BLUEPRINT-0484-R01-AC-001: Generic table mutation and foreign cursor are denied and the loss RPO stays explicit` | new case, new file |
| Corruption, key loss and custody changes disclose the RPO and purge nothing foreign | D5 | `BP-OFFLINE-REPAIR-001` | `BP-OFFLINE-REPAIR-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-OFFLINE-REPAIR-AC-001: Corruption, key loss and custody changes disclose the RPO and purge nothing foreign` | new case, new file |
| An incomplete descriptor blocks preload and queue activation | D5 | `BP-OFFLINE-REPAIR-001` | `BP-BLUEPRINT-0308-R02-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-BLUEPRINT-0308-R02-AC-001: An incomplete descriptor blocks preload and queue activation` | new case, new file |
| 409, 401, timeout and exhausted retries keep the intent visible | D5 | `BP-OFFLINE-REPAIR-001` | `BP-BLUEPRINT-0314-R01-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-BLUEPRINT-0314-R01-AC-001: 409, 401, timeout and exhausted retries keep the intent visible` | new case, new file |
| A roster intent replayed after revocation, migration and reordering conflicts explicitly | D5 | `BP-OFFLINE-REPAIR-001` | `BP-BLUEPRINT-0408-R02-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-BLUEPRINT-0408-R02-AC-001: A roster intent replayed after revocation, migration and reordering conflicts explicitly` | new case, new file |
| A custody change after local save shows the retained intent or an explicit recovery | D5 | `BP-OFFLINE-REPAIR-001` | `BP-BLUEPRINT-0483-R03-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-BLUEPRINT-0483-R03-AC-001: A custody change after local save shows the retained intent or an explicit recovery` | new case, new file |
| A lost device or corrupted key states the RPO and a repair path | D5 | `BP-OFFLINE-REPAIR-001` | `BP-BLUEPRINT-0623-FRESH021-AC-003` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-BLUEPRINT-0623-FRESH021-AC-003: A lost device or corrupted key states the RPO and a repair path` | new case, new file |
| Crash, lost response and authorization change never create a second effect | D5 | `BP-OFFLINE-SEND-001` | `BP-OFFLINE-SEND-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-OFFLINE-SEND-AC-001: Crash, lost response and authorization change never create a second effect` | new case, new file |
| An unreachable backend keeps the intent pending until foreground recovery | D5 | `BP-OFFLINE-SEND-001` | `BP-BLUEPRINT-0018-R02-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-BLUEPRINT-0018-R02-AC-001: An unreachable backend keeps the intent pending until foreground recovery` | new case, new file |
| Arbitrary table names, credentials and unsupported payloads are refused before saving | D5 | `BP-OFFLINE-SEND-001` | `BP-BLUEPRINT-0070-R02-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-BLUEPRINT-0070-R02-AC-001: Arbitrary table names, credentials and unsupported payloads are refused before saving` | new case, new file |
| An installable surface without an admitted journey queues nothing | D5 | `BP-OFFLINE-SEND-001` | `BP-BLUEPRINT-0303-R03-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-BLUEPRINT-0303-R03-AC-001: An installable surface without an admitted journey queues nothing` | new case, new file |
| A changed role or roster yields a typed outcome before any effect | D5 | `BP-OFFLINE-SEND-001` | `BP-BLUEPRINT-0313-R01-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-BLUEPRINT-0313-R01-AC-001: A changed role or roster yields a typed outcome before any effect` | new case, new file |
| An uncertain effect stays indeterminate until authenticated status resolves it | D5 | `BP-OFFLINE-SEND-001` | `BP-BLUEPRINT-0320-R01-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-BLUEPRINT-0320-R01-AC-001: An uncertain effect stays indeterminate until authenticated status resolves it` | new case, new file |
| A mixed batch gets a typed result per item and no credential in the payload | D5 | `BP-OFFLINE-SEND-001` | `BP-BLUEPRINT-0407-R02-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-BLUEPRINT-0407-R02-AC-001: A mixed batch gets a typed result per item and no credential in the payload` | new case, new file |
| Generic table mutation and foreign cursor are denied and the loss RPO stays explicit | D5 | `BP-OFFLINE-SEND-001` | `BP-BLUEPRINT-0484-R02-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-BLUEPRINT-0484-R02-AC-001: Generic table mutation and foreign cursor are denied and the loss RPO stays explicit` | new case, new file |
| A log authored under limits yields one intent and duplicate sync adds no work evidence | D5 | `BP-OFFLINE-SEND-001` | `BP-BLUEPRINT-0623-FRESH021-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-BLUEPRINT-0623-FRESH021-AC-001: A log authored under limits yields one intent and duplicate sync adds no work evidence` | new case, new file |
| Reachable Wi-Fi with an unreachable server is never "synchronized" | D5 | `BP-OFFLINE-STATUS-UX-001` | `BP-OFFLINE-STATUS-UX-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-OFFLINE-STATUS-UX-AC-001: Reachable Wi-Fi with an unreachable server is never "synchronized"` | new case, new file |
| Structured stores survive restart and the service worker never serves private responses | D5 | `BP-OFFLINE-STORAGE-ARCHITECTURE-001` | `BP-OFFLINE-STORAGE-ARCHITECTURE-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-OFFLINE-STORAGE-ARCHITECTURE-AC-001: Structured stores survive restart and the service worker never serves private responses` | new case, new file |
| Installability and caching expose no unproven transports | D5 | `BP-OFFLINE-UNSUPPORTED-TRANSPORT-001` | `BP-OFFLINE-UNSUPPORTED-TRANSPORT-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-OFFLINE-UNSUPPORTED-TRANSPORT-AC-001: Installability and caching expose no unproven transports` | new case, new file |
| Real mutants and two-device cases prove the offline boundaries | D5 | `BP-OFFLINE-VERIFICATION-001` | `BP-OFFLINE-VERIFICATION-AC-001` | `JEST-CASE backend/src/common/graph-api-sync-acceptance.spec.ts::graph api-sync acceptance BP-OFFLINE-VERIFICATION-AC-001: Real mutants and two-device cases prove the offline boundaries` | new case, new file |

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file):

```text
Implement Feature 57 (BPB-API-SYNC) from @features/feature-57-api-sync.md on branch `feature/57-api-sync`.

Scope: D2 policy helpers (journey admission, lease monotonicity, cursor binding, send-result state machine, conflict classes), D3 services in sync and offline, D4 controllers/DTOs, D5 acceptance. Do not touch Flutter or portal files (client halves live in Features 25/27/28). Do not add a generic table or action envelope; do not build peer-to-peer or predictive caching. Reuse Feature 56 reservations for idempotency.

Map every Gherkin scenario in the Test Coverage Map to its anchor in features/anchors/BPB-API-SYNC.json; a case marked "new" is written in the named declared file (or the listed new path) with exactly the anchor case name.
Order: migrations and Prisma schema -> DTOs and policy helpers (D2) -> services (D3) -> controllers, portal and native surfaces (D4) -> acceptance cases (D5).
Run the canonical backend verification (docker info first, then `node scripts/canonical-backend-verification.mjs run` and `check`), regenerate backend/openapi.json plus the TypeScript and Dart projections through the pinned scripts, and update the living reference docs named in this file.
Do not implement behavior that is not in this spec. A disabled row must have no reachable success path in the active release profile.
```

**Reference updates for this feature:** `docs/architecture/specs/API_DESIGN_SPEC.md` section 4 (sync protocol), `docs/architecture/OFFLINE_SYNC.md` if present, `docs/architecture/ROUTE_CLASSIFICATION.md`, `backend/openapi.json` and generated TypeScript/Dart projections.

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-API-SYNC.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPB-API-SYNC`: `backend/src/sync/api-sync.controller.ts`, `backend/src/sync/api-sync.helper.ts`, `backend/src/sync/dto/api-sync.dto.ts`

---

## Definition of Done

- [ ] every anchor in the Test Coverage Map implemented and passing in its canonical check (`CANONICAL-SPECIFICATION-V1` for D1, `CANONICAL-BACKEND-V1` or the surface recipe for D2-D5)
- [ ] migrations applied and reversible; Prisma schema, `backend/openapi.json` and generated TypeScript/Dart clients regenerated through the pinned scripts and the whole diff reviewed
- [ ] isolation / authorization negative tests pass (cross-tenant, cross-school, cross-resource, stale-grant, group-root-without-leaf)
- [ ] UX states (loading, empty, error, offline/online-only, denied) and accessibility verified on the surfaces this feature touches; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated and no surface claims a row the active profile has not enabled
- [ ] the four required mutants (timestamp cursor, missing partition, discard-on-conflict, duplicate operation identity) each fail the matrix and are recorded
- [ ] route probe proves no client-chosen table name is accepted by any reachable sync route
- [ ] `clinic_visits` absent from the generated offline allowlist and refused by every reachable sync route with zero rows written (cross-checked with Feature 07)
- [ ] write-path reconciliation (open question 7) recorded in the task catalogue before D3 starts
- [ ] two-device and process-kill cases preserve the declared RPO (server half; client half cross-referenced to Features 25/27/28)

---

## Out of Scope

- Client-side Drift stores, encryption, restart recovery and UI status widgets: [Feature 25 — Native Offline Journeys](feature-25-native-offline-journeys.md), [Feature 27 — Offline Boundaries](feature-27-offline-boundaries.md), [Feature 28 — Offline Recovery](feature-28-offline-recovery.md). This defers the client halves of the six atomic rows only; the client halves of `STATUS-UX`, `STORAGE-ARCHITECTURE`, `FOREGROUND-RECOVERY`, `DOCUMENT-CUSTODY` and `BP-BLUEPRINT-0674` are not dropped but remain an OPEN gap with no owner yet (open question 6).
- Durable idempotency reservation and `INDETERMINATE` semantics: [Feature 56 — Durable Idempotency and Replay](feature-56-api-replay.md).
- Strict DTO/error envelope: [Feature 53 — API DTO Strictness](feature-53-api-dto-errors.md); principal/scope authority: [Feature 51 — API Authority](feature-51-api-authority.md).
- Asset and stock scan intents: [Feature 58 — Asset and Stock Journeys](feature-58-asset-stock-journeys.md) (uses this envelope).
- Peer-to-peer sync, predictive private caching, guaranteed background delivery, recovery of lost device bytes: not built.
- Offline file capabilities and private signed URL caching: never cached (file features).
- PWA service-worker retirement code: portal LB-18 work item (not in this feature's write paths).
- Country/institution evidence cohorts for offline admission: Feature 28.

---

## Release Status

| Row | State |
|-----|-------|
| `BP-OFFLINE-PRELOAD-001`, `INTENT`, `PULL`, `SEND`, `CONFLICT`, `REPAIR` | Disabled in list C of `FIRST_SCHOOL_PORTAL_V1` (online-only portal; LB-18). Routes absent or denied. |
| Control rows `APPROVAL-DRAFT`, `DOCUMENT-CUSTODY`, `FOREGROUND-RECOVERY`, `JOURNEY-ADMISSION`, `STATUS-UX`, `STORAGE-ARCHITECTURE`, `UNSUPPORTED-TRANSPORT`, `VERIFICATION` | Not enabled operations; they govern any future offline admission. In V1 their effect is the negative: no offline portion, no service worker business data, honest claims. |
| Waiting on owner decisions | Which journey is offline-capable first and its evidence cohort (OWNER-UX-001, Feature 28), reversal of LB-18 for a native profile, lease and retention values (measurement), catalogue ids (LB-09). |
| Post-launch | Native attendance offline first; other journeys one at a time. |

**Activation blockers from the register (generated).** 14 of the 14 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? Answer for this feature:

**1. Specification integrity** - evidence that this spec is the correct, current, complete-enough expression of the intended outcome, and what would prove it wrong.

- The 14 requirements (52 ACs) trace to the BP-OFFLINE-* family and 40-odd Blueprint-derived acceptance entries across BLUEPRINT.md offline chapters; identical-text ACs under different owners (for example 0303 R01-R03, 0483 R01-R03) are covered by shared scenarios, so no criterion is dropped.
- Live code was read: `POST /sync/:table` with `ALLOWED_SYNC_TABLES`, server upsert that can still let a write without a base version win, timestamp-cursor pulls, Flutter `SyncOperation(table, entityId, data)`, portal generic queue; each contradicts a clause and is mapped to its replacement. The Flutter queue's conflict rule is no longer one of them: a change stays in review unless a named person chose "keep mine" against a specific server version, a newer server record is never silently overwritten, and attendance marks on a submitted, completed or approved register stay in review until the server's correction path exists.
- The release profile lists all six atomic offline rows as disabled and LB-18 makes the portal online-only, so the spec states disabled-in-V1 and a server-half scope instead of implying an offline launch.

*Falsifiers (any of these returns the work to the earliest affected phase and repairs the clause before code is made green):*

- The first native profile needs an offline operation whose conflict cannot be declared per operation (then a generic rule is argued, which the spec forbids).
- Measurement shows foreground-only reconciliation cannot meet the low-end network envelope.
- A school's shared devices cannot support per-principal encrypted partitions.
- A mutant listed in VERIFICATION passes the matrix (the matrix is wrong).

**2. Implementation conformance** - requirement -> AC -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control:

| Requirement | AC | Decision | Implementation boundary | Independent evidence | Production signal | Recovery control |
|---|---|---|---|---|---|---|
| `BP-OFFLINE-APPROVAL-DRAFT-001` | `BP-OFFLINE-APPROVAL-DRAFT-AC-001` | DECISION::BP-OFFLINE-APPROVAL-DRAFT-001 | PRODUCT-D2..D5-BPB-API-SYNC | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | Track stale proposed decisions. | Require authorized re-review with the current policy and subject. |
| `BP-OFFLINE-CONFLICT-001` | `BP-OFFLINE-CONFLICT-AC-001`, `BP-BLUEPRINT-0185-R03-AC-001`, `BP-BLUEPRINT-0313-R02-AC-001`, `BP-BLUEPRINT-0315-R01-AC-001`, `BP-BLUEPRINT-0408-R01-AC-001`, `BP-BLUEPRINT-0483-R02-AC-001` | DECISION::BP-OFFLINE-CONFLICT-001 | PRODUCT-D2..D5-BPB-API-SYNC | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | offline conflict/intent age. | Configured reviewer reconciles under current authority. |
| `BP-OFFLINE-DOCUMENT-CUSTODY-001` | `BP-OFFLINE-DOCUMENT-CUSTODY-AC-001` | DECISION::BP-OFFLINE-DOCUMENT-CUSTODY-001 | PRODUCT-D2..D5-BPB-API-SYNC | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | Expose document expiry and custody failure. | Remove access and obtain a new authorized artifact when online. |
| `BP-OFFLINE-FOREGROUND-RECOVERY-001` | `BP-OFFLINE-FOREGROUND-RECOVERY-AC-001` | DECISION::BP-OFFLINE-FOREGROUND-RECOVERY-001 | PRODUCT-D2..D5-BPB-API-SYNC | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | Expose stalled queue and storage pressure. | Offer foreground status/retry and authorized support handoff. |
| `BP-OFFLINE-INTENT-001` | `BP-OFFLINE-INTENT-AC-001`, `BP-BLUEPRINT-0018-R01-AC-001`, `BP-BLUEPRINT-0070-R01-AC-001`, `BP-BLUEPRINT-0185-R02-AC-001`, `BP-BLUEPRINT-0303-R02-AC-001`, `BP-BLUEPRINT-0310-R02-AC-001`, `BP-BLUEPRINT-0312-R01-AC-001`, `BP-BLUEPRINT-0318-R02-AC-001`, `BP-BLUEPRINT-0407-R01-AC-001`, `BP-BLUEPRINT-0483-R01-AC-001`, `BP-BLUEPRINT-0673-R02-AC-001` | DECISION::BP-OFFLINE-INTENT-001 | PRODUCT-D2..D5-BPB-API-SYNC | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | pending age and failed reachability. | Manual foreground reconciliation. |
| `BP-OFFLINE-JOURNEY-ADMISSION-001` | `BP-OFFLINE-JOURNEY-ADMISSION-AC-001` | DECISION::BP-OFFLINE-JOURNEY-ADMISSION-001 | PRODUCT-D2..D5-BPB-API-SYNC | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | Detect missing journey descriptor. | Keep the operation online-only until independent boundary evidence exists. |
| `BP-OFFLINE-PRELOAD-001` | `BP-OFFLINE-PRELOAD-AC-001`, `BP-BLUEPRINT-0303-R01-AC-001`, `BP-BLUEPRINT-0308-R01-AC-001`, `BP-BLUEPRINT-0310-R01-AC-001`, `BP-BLUEPRINT-0673-R01-AC-001`, `BP-BLUEPRINT-0674-AC-001` | DECISION::BP-OFFLINE-PRELOAD-001 | PRODUCT-D2..D5-BPB-API-SYNC | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | Observe unsupported offline attempts. | Retain an authorized draft where allowed and show the required online boundary. |
| `BP-OFFLINE-PULL-001` | `BP-OFFLINE-PULL-AC-001`, `BP-BLUEPRINT-0069-R01-AC-001`, `BP-BLUEPRINT-0311-R01-AC-001`, `BP-BLUEPRINT-0322-R02-AC-001`, `BP-BLUEPRINT-0406-AC-001`, `BP-BLUEPRINT-0484-R01-AC-001` | DECISION::BP-OFFLINE-PULL-001 | PRODUCT-D2..D5-BPB-API-SYNC | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | partition/cursor mismatch. | Quarantine old copy and full resync. |
| `BP-OFFLINE-REPAIR-001` | `BP-OFFLINE-REPAIR-AC-001`, `BP-BLUEPRINT-0308-R02-AC-001`, `BP-BLUEPRINT-0314-R01-AC-001`, `BP-BLUEPRINT-0408-R02-AC-001`, `BP-BLUEPRINT-0483-R03-AC-001`, `BP-BLUEPRINT-0623-FRESH021-AC-003` | DECISION::BP-OFFLINE-REPAIR-001 | PRODUCT-D2..D5-BPB-API-SYNC | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | Detect descriptor mismatch and storage pressure. | Pause capture safely and offer non-destructive authorized repair. |
| `BP-OFFLINE-SEND-001` | `BP-OFFLINE-SEND-AC-001`, `BP-BLUEPRINT-0018-R02-AC-001`, `BP-BLUEPRINT-0070-R02-AC-001`, `BP-BLUEPRINT-0303-R03-AC-001`, `BP-BLUEPRINT-0313-R01-AC-001`, `BP-BLUEPRINT-0320-R01-AC-001`, `BP-BLUEPRINT-0407-R02-AC-001`, `BP-BLUEPRINT-0484-R02-AC-001`, `BP-BLUEPRINT-0623-FRESH021-AC-001` | DECISION::BP-OFFLINE-SEND-001 | PRODUCT-D2..D5-BPB-API-SYNC | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | pending age and failed reachability. | Manual foreground reconciliation. |
| `BP-OFFLINE-STATUS-UX-001` | `BP-OFFLINE-STATUS-UX-AC-001` | DECISION::BP-OFFLINE-STATUS-UX-001 | PRODUCT-D2..D5-BPB-API-SYNC | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | Monitor unresolved work hidden by UI and reachability failures. | Restore visible attention and safe manual recovery. |
| `BP-OFFLINE-STORAGE-ARCHITECTURE-001` | `BP-OFFLINE-STORAGE-ARCHITECTURE-AC-001` | DECISION::BP-OFFLINE-STORAGE-ARCHITECTURE-001 | PRODUCT-D2..D5-BPB-API-SYNC | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | Monitor migration/corruption and forbidden cache class. | Quarantine damaged partitions and recover only acknowledged data. |
| `BP-OFFLINE-UNSUPPORTED-TRANSPORT-001` | `BP-OFFLINE-UNSUPPORTED-TRANSPORT-AC-001` | DECISION::BP-OFFLINE-UNSUPPORTED-TRANSPORT-001 | PRODUCT-D2..D5-BPB-API-SYNC | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | Detect unsupported capability/marketing claim. | Retract it and preserve a separately reviewed proposal if needed. |
| `BP-OFFLINE-VERIFICATION-001` | `BP-OFFLINE-VERIFICATION-AC-001` | DECISION::BP-OFFLINE-VERIFICATION-001 | PRODUCT-D2..D5-BPB-API-SYNC | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | Show missing environment/criterion evidence. | Block journey completion and rerun the exact affected recovery cases. |

*Detect:* Anchors D2-D5, the four required mutants, route probe for table envelopes, `sync_cursor_denied`, `sync_intent_pending_age` and descriptor-mismatch signals.

*Contain:* Per-journey profile rows; lease revocation as a server-side kill switch per partition; legacy routes denied; no environment flag.

*Reverse:* Disable the journey row (cached content locks at next contact); legacy routes can only return in non-production; intents and conflicts are append-only and never deleted.

**3. Completion path**

| State | What makes it true for this feature |
|---|---|
| IMPLEMENTED | Descriptor, lease, intent, change-log, conflict and repair-advisory tables and endpoints merged; legacy table-envelope routes denied. |
| VERIFIED | 260 anchors pass with the four required mutants failing as designed. |
| CODE-CONVERGED | The INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H and Features 25/27/28 client halves green against the same fixtures. |
| RELEASE-READY | A native profile for the first journey (attendance) is approved with evidence cohort (Feature 28), LB-18 reversal for native and measured thresholds. |
| PRODUCTION-COMPLETE | A term of live offline attendance with zero duplicate effects, all indeterminate intents reconciled within the window and honest sync status in field checks. |

*Critical journeys and SLO signals:* Critical journeys: preload, save intent, send, pull, resolve conflict, repair; signals as listed; 99.5 percent of intents non-indeterminate within the reconcile window.

*Observation window:* 28 days from go-live of the profile that first enables this (the OWNER-OPS-001-ONCALL convention: S3 to S3+28 with paper dual-running for FIRST_SCHOOL_PORTAL_V1); extending it to one school term after the first offline-enabled native profile is an OPEN recommendation for that profile's owner, not an approved value.

*Owned follow-ups:* Further offline journeys one at a time, PWA decision, catalogue ids. Owner: engineering lead; product owner for journey selection.

*FIXED-NOT-LIVE rule:* nothing in this feature may be reported fixed-but-not-live without a named owner action; the owner actions are: journey selection and LB-18 reversal for native (OWNER-UX-001), lease/retention values from measurement, catalogue ids (LB-09).

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).

---

## PROVISIONAL 2026-12-29: retained report reads (J203)

- **FR-035** (J203, PROVISIONAL CTO ruling 2026-12-31, narrows FR-005): List, open and keep require `reports.retained.read` (Read retained reports, nobody by default) AND `finance.export.retrieve` at the resolved acting school. Only `finance.export` is mapped. No support or impersonation. Under FR-032, keep refuses before writing without a live rule and otherwise accepts only the person's own unrevoked, unexpired export selected at that school. No export creation, renewal or revoke authority is added.
  - AC1: All seven acts require second factor and acting-school scope before key reservation. Replays recheck authority and current visibility; never disclose revoked or expired reports. Bind each write intent to actor, school, act, content digest and outcome atomically, independently of headers.
  - AC2: Under the grant lock only the newest version, still draft, reviewed unchanged and authored by another person may go live. Enforce draft → live → ended only, including privileged writes.
  - AC3: The screen offers only that version, clears it on refresh failure and retries a factor refusal once with the original key after confirmation.
  - Read AC1: From the account menu in an unrestricted build, pick an own live report without entering an identifier. Display the as-of identity, observation time and expiry, not current data. Audit each open before disclosure; no disclosure if audit fails. Handle loading, empty, failure and refusal.
  - Read AC2: For both GETs refuse absent grants, split schools, wrong tenant, missing second factor and support. Exclude other principals, schools, tenants, unmapped kinds and locked rows from the picker; recheck at open, retaining typed locks.
  - Read AC3: Single-reader act, no approval. Both read bindings have distinct pending registrations, not release admission.
  - AC4: Backend and portal type checks and source caps apply.
  - Proof: `backend/src/sync/retained-reports.route.repo-contract.test.ts` (AppModule and whole-chain PGlite), `apps/portal/src/tests/routes/retained-reports.test.tsx`, `apps/portal/src/tests/routes/retention-rule.test.tsx`, `apps/portal/src/tests/lib/api/retention-mfa.test.ts`, backend and portal type checks.

J203 / BM-345 — PROVISIONAL registration and duty mapping for review. These are not release admissions. The publication proof is `backend/src/sync/retained-reports.route.repo-contract.test.ts` (AC2: author refusal and stale-version race).

| Operation | Requirement pending registration | Binding | Duty |
| --- | --- | --- | --- |
| `sync.retained_report.create` | `BP-RETAINED-REPORT-CREATE-001` | `POST /api/v1/sync/retained-reports` | Single: keep own readable export |
| `sync.retention_rule.state` | `BP-RETENTION-RULE-STATE-001` | `GET /api/v1/sync/retention-rules` | Single: either rule grant |
| `sync.retention_rule.draft` | `BP-RETENTION-RULE-DRAFT-001` | `POST /api/v1/sync/retention-rules/draft` | Single: author |
| `sync.retention_rule.publish` | `BP-RETENTION-RULE-PUBLISH-001` | `POST /api/v1/sync/retention-rules/publish` | Two: publisher must differ from author |
| `sync.retention_rule.terminate` | `BP-RETENTION-RULE-TERMINATE-001` | `POST /api/v1/sync/retention-rules/terminate` | Single: holder of draft grant |
