# Feature: Principal Capabilities: Grants, Delegation and Fail-Closed Authorization

**Feature ID:** 30
**BrightPath feature:** BPA-PRINCIPAL-CAPABILITIES
**Branch pattern:** `feature/30-principal-capabilities`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Authority comes only from effective-dated, scoped grants of exact operations that no grantor can widen beyond their own delegation ceiling, that can be narrowed or revoked at a defined boundary, and that every direct, delayed, offline and exported path re-checks, so a role label, a rank or a missing annotation never grants access.
**Graph tasks:** PRODUCT-D1-BPA-PRINCIPAL-CAPABILITIES (spec) · PRODUCT-D2..D5-BPA-PRINCIPAL-CAPABILITIES (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-09](feature-09-communication-moderation.md) `PRODUCT-D3-BPA-COMMUNICATION-MODERATION` (before this feature's D4/D5); [feature-15](feature-15-durable-process.md) `PRODUCT-D3-BPA-DURABLE-PROCESS` (before this feature's D4/D5); [feature-19](feature-19-finance-collection.md) `PRODUCT-D3-BPA-FINANCE-COLLECTION` (before this feature's D4/D5); [feature-21](feature-21-identity-relationships.md) `PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS` (before this feature's D4/D5); [feature-31](feature-31-record-boundaries.md) `PRODUCT-D3-BPA-RECORD-BOUNDARIES` (before this feature's D4/D5); [feature-36](feature-36-tenancy-lifecycle.md) `PRODUCT-D3-BPA-TENANCY-LIFECYCLE` (before this feature's D4/D5); [feature-37](feature-37-tenant-isolation.md) `PRODUCT-D3-BPA-TENANT-ISOLATION` (before this feature's D4/D5); [feature-39](feature-39-typed-offline.md) `PRODUCT-D3-BPA-TYPED-OFFLINE` (before this feature's D4/D5); [feature-42](feature-42-web-native-credentials.md) `PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Co-delivered cluster (mutual D3 prerequisites, delivered together): 01, 02, 05, 14, 15, 18, 19, 21, 31, 36, 37, 39, 42, 52, 73. Functional context (informative, not graph edges): [BPA-TENANT-ISOLATION](feature-37-tenant-isolation.md) (tenant, school and resource predicates; `BP-PAGE-COMPLETENESS-001`); [BPA-TENANCY-LIFECYCLE](feature-36-tenancy-lifecycle.md) (`BP-REVOCATION-001`); [BPA-IDENTITY-RELATIONSHIPS](feature-21-identity-relationships.md) (principal binding, invitations); [BPA-WEB-NATIVE-CREDENTIALS](feature-42-web-native-credentials.md) (session surfaces); [BPA-DURABLE-PROCESS](feature-15-durable-process.md) (jobs and events); [BPA-NATIVE-SESSION-CUSTODY](feature-26-native-session-custody.md) (feature 26, audit atomicity and event catch-up); and, because the graph proves the grant model against their enabled operations, [BPA-RECORD-BOUNDARIES](feature-31-record-boundaries.md) (feature 31), [BPA-COMMUNICATION-MODERATION](feature-09-communication-moderation.md), [BPA-FINANCE-COLLECTION](feature-19-finance-collection.md) and [BPA-TYPED-OFFLINE](feature-39-typed-offline.md)
**Related:** BP-BLUEPRINT-0128-001, -0135-001, -0138-001, -0142-001, BP-CUSTOM-ROLE-COMPOSITION-001, BP-GRANT-ISSUE-001, BP-GRANT-NARROW-001, BP-GRANT-REVOKE-001 (18 acceptance entries); BP-CAND-0045, 0128, 0131..0135, 0138, 0142, 0220, 0243, 0360; `docs/architecture/RBAC.md`; ADR-005, ADR-006, ADR-007; owner decisions OWNER-GRANT-001, LB-05, LB-06-F09, LB-21 (isolation proof); CLAUDE.md rules 8 and 10; INV-AUTHZ-028

---

## User Stories

### US-30.1: Role names and ranks never create authority; missing metadata denies
**As a** school administrator and security reviewer  
**I want** owner, platform-admin, nurse or any other label to grant nothing without exact operation and resource grants, and an operation with a removed relationship, purpose, time, MFA or duty condition to deny  
**So that** no label, rank or tenant-only fallback can open protected data

**Priority:** P1  
**Independent test:** Assign owner/platform-admin/nurse labels with no grants and request protected data (denied); remove one condition (relationship, purpose, time, MFA, duty) from a protected operation (denied, no rank fallback).  
**Acceptance scenarios:** see ### US-30.1 under Acceptance Criteria

### US-30.2: Every path authorizes consistently, proved with independent fixtures
**As a** platform security owner  
**I want** request, replay, event, export, file, job and provider-effect paths to each deny new work under revoked authority while the valid scoped counterpart succeeds  
**So that** a check removed from any one path is detected by separately constructed authorized and forbidden fixtures

**Priority:** P1  
**Independent test:** Revoke an actor and invoke each of the seven paths directly: all deny new work; invoke the valid scoped counterpart: all succeed; delete one live check: the matching fixture fails.  
**Acceptance scenarios:** see ### US-30.2 under Acceptance Criteria

### US-30.3: Issue a grant no wider than the grantor's delegation authority
**As a** school administrator  
**I want** to issue one effective-dated role, capability or resource grant derived by the server from my own ceiling  
**So that** self-escalation, sibling-school scope, forbidden duty combinations, stale grantors and duplicate races are refused before an active grant exists, and notification failure never changes the grant

**Priority:** P1  
**Independent test:** Attempt self-escalation, a sibling-school grant, a conflicting duty, a stale grantor and a concurrent duplicate (each refused); issue a valid scoped grant (one provenance-bearing grant); fail the notification (grant intact, delivery failed).  
**Acceptance scenarios:** see ### US-30.3 under Acceptance Criteria

### US-30.4: Narrow one live grant at a defined boundary
**As a** school administrator  
**I want** to narrow a live grant at an effective boundary while keeping its history  
**So that** requests, caches, exports, downloads, queued work and events crossing the boundary observe the narrower scope

**Priority:** P3  
**Independent test:** Narrow a grant to one subject; cached lists, a pending export and a queued job started before the boundary now observe only the narrower scope; initiated external effects enter restricted reconciliation.  
**Acceptance scenarios:** see ### US-30.4 under Acceptance Criteria

### US-30.5: Revoke one grant without deleting the principal or unrelated grants
**As a** school administrator and departing staff member's manager  
**I want** revocation and staff exit to remove access at the next protected boundary across direct, stale-token, offline, job, event and file paths  
**So that** hidden navigation is never the only control, history and authorized payslip access remain, and reinstatement races resolve safely

**Priority:** P1  
**Independent test:** Revoke a grant; call the operation directly, with a stale token, by offline replay, via a queued job and via an event: all deny; unrelated grants and the principal remain; payslip access and payroll recovery remain.  
**Acceptance scenarios:** see ### US-30.5 under Acceptance Criteria

### US-30.6: Custom role composition preserves every restriction
**As a** school administrator composing a custom role  
**I want** the union of two grants never to erase a denial, and the UI to show exact scope and only delegable operations  
**So that** a safeguarded learner purpose stays forbidden however roles are combined

**Priority:** P2  
**Independent test:** Compose a grant that forbids a safeguarded learner purpose with one that allows it: the denial survives; the composer lists only operations the actor may delegate with their exact scope.  
**Acceptance scenarios:** see ### US-30.6 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-BLUEPRINT-0128-001): Role names (owner, platform admin, principal, nurse and any other label) MUST NOT create universal authority: authority is per catalogued operation, scope and effective dates in each grant, with no wildcard and no rank.
- **FR-002** (BP-BLUEPRINT-0128-001): Assigning a high-rank or platform label without exact operation and resource grants MUST deny protected data, and rank MUST never bypass school, tenant or purpose restrictions.
- **FR-003** (BP-BLUEPRINT-0135-001): NestJS MUST authorize asynchronous and direct business paths identically: request, replay, event, export, file, job and provider-effect paths each MUST re-check current authority and deny new work when authority is revoked, while the valid scoped counterpart succeeds.
- **FR-004** (BP-BLUEPRINT-0135-001): A stored token, cached authorization or retained payload MUST NOT supply past authority at a later protected boundary.
- **FR-005** (BP-BLUEPRINT-0138-001): A protected operation lacking authorization metadata (operation id, required capability, relationship, purpose, time, MFA or duty condition) MUST fail closed; removing any one condition MUST yield a denial, never a fallback to role rank or tenant-only access.
- **FR-006** (BP-BLUEPRINT-0142-001): Authorization evidence MUST use independently constructed adverse fixtures: removing each live capability, elevation or scope check across direct and delayed paths MUST turn a separately constructed authorized fixture from success to failure or a forbidden fixture from denial to success in the test, so the check is proved to matter.
- **FR-007** (BP-CUSTOM-ROLE-COMPOSITION-001): Custom role composition MUST preserve all restrictive conditions: composing two grants where one forbids a safeguarded learner purpose MUST NOT erase the denial by union.
- **FR-008** (BP-CUSTOM-ROLE-COMPOSITION-001): The custom-role UI MUST show the exact scope and expose only operations the actor may delegate.
- **FR-009** (BP-GRANT-ISSUE-001): Issuing a grant MUST create exactly one effective-dated role, capability or resource grant no wider than the grantor's delegation authority; NestJS MUST derive the delegable scope and MUST reject a caller-selected ceiling, privileged role, foreign school or forbidden duty combination before any active assignment appears.
- **FR-010** (BP-GRANT-ISSUE-001): Self-escalation, sibling-school scope, a conflicting duty, a stale grantor and a concurrent duplicate MUST be denied before an active grant appears; an expired or wrong-school grant MUST deny even for a high-rank title while a valid scoped low-rank capability succeeds without a wildcard.
- **FR-011** (BP-GRANT-ISSUE-001): Identical or conflicting assignments racing under one intent, with a lost acknowledgement, MUST leave one provenance-bearing assignment or a typed conflict; a retry MUST NOT create a second grant.
- **FR-012** (BP-GRANT-ISSUE-001): Grant state and notification delivery MUST be separate facts: a notification failure preserves the grant and the failed delivery, and notification success never proves the recipient accepted or exercised authority.
- **FR-013** (BP-GRANT-ISSUE-001): Hiring a staff member MUST NOT create roles; a scheduled exit MUST fence configured grants and sessions at the effective boundary while retaining employment and academic/financial history.
- **FR-014** (BP-GRANT-NARROW-001): Narrowing MUST change one live grant at a defined effective boundary while retaining its history; requests, caches, exports, downloads, queued work and events crossing the boundary MUST observe the narrower scope, and initiated external effects MUST enter restricted reconciliation.
- **FR-015** (BP-GRANT-NARROW-001): An expired or wrong-school grant on a high-rank title MUST deny, and a valid scoped low-rank capability MUST still succeed without a wildcard.
- **FR-016** (BP-GRANT-REVOKE-001): Revoking MUST remove one live grant without deleting the principal or unrelated grants; direct invocation, stale token, offline replay, job, event and file paths and reinstatement races MUST satisfy `BP-REVOCATION-001`.
- **FR-017** (BP-GRANT-REVOKE-001): At effective exit, specified access MUST be revoked at the next protected boundary while authorized payslip access and indeterminate payroll recovery are preserved, and each asset, handover and retention work item MUST be reported separately under interruption.
- **FR-018** (BP-GRANT-REVOKE-001): A revoked entitlement or relationship MUST remove the action; the direct URL, deep link, server read and offline replay MUST all deny it, and hidden navigation alone MUST NOT satisfy the criterion.
- **FR-019** (BP-GRANT-REVOKE-001, BP-GRANT-ISSUE-001): A staff exit and a user deprovision MUST end the person's access grants for every school the person leaves, not only their role rows, in the same transaction as the removal:
  1. **What ends.** Every live or not-yet-effective grant of that principal in that tenant at a school left: a staff exit leaves the school of the staff record; a school-scoped deprovision leaves the deprovisioning actor's schools. A tenant-wide actor (the only actor that may remove tenant-wide authority) also ends the principal's TENANT-scope grants, and a tenant-wide deprovision ends every grant the principal holds in the tenant. Grants at another school, in another tenant and PLATFORM grants stay untouched.
  2. **How.** A role grant ends by an appended revocation fact and a REVOKED event; the grant row is not rewritten. An operation grant, which readers judge by status, ends by the FR-014/FR-016 transition and its event; a school-named approver nomination ends by the FR-025 append path. The operations FR-017 preserves (own payslip, payroll recovery) stay; a not-yet-effective grant that mixes them with other operations keeps only those, from its own start.
  3. **Failure.** A revocation that cannot be written fails the whole exit, so an exit is never reported done while a grant survives. An exit that would leave a school with no current school administrator is refused. A removal that would end a `school_administrator` grant, live or scheduled, is refused unless the actor may revoke that role (BP-GRANT-ISSUE-001 ceiling; a legacy label is not a grantor), and an exit is refused for that before it is recorded. Every path that records an exit (the employment transition, the direct staff exit and the access exit fence) asks both administrator rules first. A due exit fence that may not end an administrator grant holds that grant alone, ends every other grant and the sessions, and is left in attention for someone who may; a due staff exit that is refused is recorded for attention, never only logged. The person's id is brought to one spelling before any comparison or lock. A grant written for the leaver, or a revocation at the school, that commits while the removal runs MUST NOT be overtaken by it. Running an exit again changes nothing.
  4. **Survivors.** A grant that survives elsewhere keeps the identity: the profile is not archived, no identity-wide ban follows and sessions of a tenant where authority survives are not ended on behalf of a school-scoped actor.
- **FR-040** (BP-BLUEPRINT-0128-001, INV-AUTHZ-350): A platform route MUST admit only a tenant-less principal holding a live platform-operator grant; a `platform_admin` or `super_admin` role row without that grant, or a row scoped to a tenant or school, MUST create no authority.
- **FR-041** (BP-GRANT-REVOKE-001, INV-AUTHZ-350): Revoking or expiring the platform-operator grant MUST end platform access on the next request, including cross-school money and tenant writes, without changing or deleting the role row.
- **FR-042** (BP-BLUEPRINT-0135-001, INV-AUTHZ-350): Every direct reader of role rows (role-mutation ceilings, control-plane capability reads, the current-authority projection) MUST apply the same rule as the request snapshot, and a dropped label MUST NOT remove the second-factor requirement it carried.
- **FR-043** (BP-BLUEPRINT-0128-001, INV-AUTHZ-353): `vendor` is a platform role with platform-wide aggregate reads only. A `vendor` row MUST create authority only for a tenant-less principal on a row with no tenant and no school, and a vendor MUST be admitted to the platform metrics, the subscription summary and the plan catalogue reads and to no route that returns per-school or personal data, including the principal transfer list. These reads are the one exception to FR-040.
- **FR-045** (BP-GRANT-BOOTSTRAP-001, INV-AUTHZ-356, PROVISIONAL): A principal holding a live platform-operator grant MUST NOT initialize an organization or accept a school invitation of any purpose. The refusal MUST say it is a platform account and a separate account is needed for a school; nothing is written and the invitation stays pending.

#### School-named approvers

Decision of 2026-12-22: each school, and each institution, names its own approvers; administrators and platform operators get no approval power automatically; nobody appoints themselves; nobody approves their own work. These clauses refine BP-GRANT-ISSUE-001 and BP-GRANT-REVOKE-001. "School" means the ADR-006 leaf school. They enable no operation and admit no release.

- **FR-019** (BP-GRANT-ISSUE-001): The approver families MUST be one closed, additively extensible list; any other value, including a wildcard, a role label or a catalogued operation id, MUST be refused before any read or write.
- **FR-020** (BP-GRANT-ISSUE-001, BP-GRANT-REVOKE-001): Only a current school administrator of that exact school, active, stepped-up and not impersonated, MUST be able to name or withdraw an approver, and MUST be re-checked under the school grant lock. No administrator or platform-operator label confers approval.
- **FR-021** (BP-GRANT-ISSUE-001): Nobody MUST be able to name, or withdraw, their own nomination.
- **FR-022** (BP-GRANT-ISSUE-001, BP-GRANT-REVOKE-001): A nominee MUST be an active person of the same tenant and a member of that school, both when named and at every approval check; a person who has left the school holds no approval from an earlier nomination. Wherever an approver module decides that membership (a naming, the approval check, and whether any nominee is still usable), a member is a staff member of the school by the one reader of FR-072 (Staff membership), asked at the database time of the rest of the decision, so an ended or revoked staff grant ends it. Transitional and PROVISIONAL, to be removed: a role label row at exactly that tenant and school also counts, whatever its label, so that no member today loses membership; while it stands, a person holding such a row stays a member after their staff grant ends.
- **FR-023** (BP-GRANT-ISSUE-001): A nomination MUST carry a finite window that ends after it starts and does not start in the past, and every naming and withdrawal MUST carry a non-blank reason of at most 500 characters.
- **FR-024** (BP-GRANT-ISSUE-001): There MUST be at most one live or scheduled nomination per person, family and school; a forbidden duty combination MUST be refused, whether the rule is a recorded pair or one the grant store holds in force (the published platform and school duty rules of feature 82 FR-017); a retried intent MUST return the first result and a changed request under the same intent MUST be refused.
- **FR-025** (BP-GRANT-REVOKE-001): Nomination history MUST be append-only: a withdrawal appends a revocation, an event and an audit row together, a nomination is withdrawn once, and a correction supersedes a predecessor of the same person, family and school in one transaction. A scheduled exit and a data erasure MUST end a nomination through the same append path and MUST NOT update its row; ending an already ended nomination does nothing. An exit or erasure in which the actor is the named person MUST be refused (`APPROVER_SELF_NAMING`), and a revoke, narrow or reinstate aimed at a nomination id MUST answer `APPROVER_NOMINATION_WITHDRAW_ONLY`. The database MUST refuse a change or deletion of a nomination and a history without its actor and reason.
- **FR-026** (BP-GRANT-ISSUE-001): The approval check MUST take the tenant from the authenticated request only, match the exact school, family and person inside the half-open window with no committed revocation (whatever its `revoked_at`), count no role-bearing, delegable or non-active grant, and refuse when the tenant is absent, the session is impersonated, the school or person is not active, or the lookup cannot be completed. The evaluation time MUST be the database clock; no consumer can supply it. When the consumer supplies its transaction, the check MUST take the school grant lock first and only then read the clock and the grants inside that transaction, and MUST refuse a transaction whose isolation level is not read committed. Naming and withdrawing take their time the same way.
- **FR-027** (BP-GRANT-ISSUE-001): Where nobody who is still an active member of the school is named for the family, others' refusal MUST carry the stable code `APPROVER_NOT_NAMED_YET` and the prompt to invite and name an approver; where another usable approver is named, `APPROVER_NOT_NAMED`. A one-person school is refused at the approval step only.
- **FR-028** (BP-GRANT-ISSUE-001): An approval of a piece of work MUST be refused when the approver is one of its authors (`APPROVER_OWN_WORK`) and when its authors are not known (`APPROVER_WORK_AUTHOR_UNKNOWN`). A module that approves work MUST use this check and supply every author from its own record, never from the caller's request body.
- **FR-034** (BP-GRANT-ISSUE-001, BP-GRANT-REVOKE-001): Every tenant, school, person, nomination and intent id that reaches the check, a naming, a withdrawal, the list or an ending MUST be compared in one spelling, whatever its letter case. An absent or empty id MUST refuse and never widen a read, and a school id that is not a uuid MUST refuse: the check answers not named, and a naming, withdrawal or ending refuses with `APPROVER_SCOPE_INVALID`. The check, a naming and a withdrawal refuse a person id that is not a uuid too. A scheduled exit MUST name its one school. The same holds for every grant writer (naming, generic issue, school role grant, reinstatement, narrowing): each MUST bring every tenant, school and person id to that one spelling at its boundary, before any comparison, lock key or query, so that the letter case of an id changes neither the lock taken nor the answer.
- **FR-035** (BP-GRANT-ISSUE-001): A forbidden duty combination MUST be judged against every duty the person holds or is scheduled to hold at that school or tenant-wide, withdrawn and revoked ones excluded.
- **FR-036** (BP-GRANT-REVOKE-001): Nomination rows, withdrawn or not, MUST NOT count against the grant read of a scheduled exit: a long nomination history never stops the exit from ending the person's other grants. A scheduled exit MUST page through every grant row of the leaver at its school inside one transaction, without holding them all at once, and end every unended grant it does not preserve, the ones not started yet included, keeping the original start of anything preserved; it is done only when none is left. Several grants that narrow to one preserved set MUST end as one grant that covers no time none of them covered (of two that neither overlap nor touch, the one that starts first stays), and the removal completes. A surviving preserved grant is a live grant: the sessions are kept (FR-013). A path that removes access MUST NOT refuse at a ceiling: an exit or erasure ends every unended nomination, one page at a time. A nomination that cannot be ended MUST NOT keep the leaver's other grants or sessions alive, and leaves the exit visibly unfinished. Withdrawn nominations MUST NOT count against the cap of an approver lookup either. A read or an issue MUST NOT decide on part of a list: a person's held duties past 200 and an approver lookup past 200 unended rows MUST each refuse with a named error and write nothing.
- **FR-037** (BP-GRANT-ISSUE-001): The check MUST NOT admit a named person who holds today, at the school or tenant-wide, a duty forbidden beside the family, in whatever order the two were given. A naming, and a check inside a writing transaction, MUST take the per-person duty lock of the tenant before reading the person's duties: the school lock first, then the person lock. Every other path that grants a duty MUST take the same lock in the same order. A reinstatement MUST be refused when the grant it puts back is forbidden beside a duty the person holds.
- **FR-038** (BP-GRANT-ISSUE-001): An issue, a school role grant or a reinstatement MUST be judged against every duty the person holds or is scheduled to hold, tenant-wide and at every school it covers, school-named nominations included and revoked or withdrawn ones excluded, and refused with `ACCESS.GRANT.DUTY_CONFLICT`. A duty-rule read past its cap MUST refuse, never answer with part of the rules.
- **FR-039** (BP-GRANT-ISSUE-001, BP-GRANT-REVOKE-001): The application MUST serve the naming, withdrawal and list routes. In a release-restricted runtime each MUST be refused unless a signed release manifest for that school lists its operation, and the school in the path MUST be the session's school. A browser session MUST step up for the role-grant purpose on the two write routes. The list MUST state its paging mode, and `APPROVER_NOMINATION_WITHDRAW_ONLY` MUST be a registered error code. Their catalogue rows, and those of the two capability grant routes (FR-086), cite `BP-NAMED-CAPABILITY-001`, pending registration (ledger BM-139; the owner registers it before main). It is pending because no registered id fits: `BP-GRANT-ISSUE-001` and `BP-GRANT-REVOKE-001` describe granting and revoking but are on release list A, so citing them would put these routes in the first release; no register row describes the list read; and `BP-BLUEPRINT-0420-001`, cited before, is a check every protected route passes, not these acts. No release list names the pending id, so serving them is an owner act.
- **FR-073** (BP-GRANT-ISSUE-001, BP-GRANT-REVOKE-001): Outside a release build, the school access screen MUST give a school administrator an Approvers tab, reachable from the School access menu entry, that shows every approver family the server lists with the people named for it, names another person for a family with an end date and a reason, and withdraws a nomination with a reason, both after the role-grant step-up. The person MUST be chosen from the server's list of the staff of that school (FR-097): no screen field takes an identifier, the administrator is not offered, and a person who is staff only at another school is never listed. Staff who hold only a role label are not offered, although the naming route still accepts them: the picker offers fewer people than the server admits, never more. The administrator's list read MUST therefore return the closed family list with each page and each named person's display name from that school's tenant; the screen MUST NOT keep its own family list. Only a person holding a live school administrator grant at that school, whom the server's capability projection admits to issue school access, MUST see the tab; a release build MUST NOT show it; and every refusal MUST be shown with its reason and code.
- **FR-029** (BP-GRANT-ISSUE-001): The closed list MUST carry every family for which a consuming lifecycle asks a school to name a person, under exactly one spelling; a consumer using another spelling MUST map it to the listed one. Listing a family only lets a school name a person for it: it admits no operation, supplies no rule or legal basis and enables no workflow. Platform, release-profile and capability authorities are not school families and MUST NOT be listed, except that each school-named capability of FR-088 has one listed holder family, which names who may perform that one act in that school (FR-070). A census over the production backend source MUST fail when a call site passes a family that is not listed or that cannot be resolved to a string; a port types its family as `ApproverFamily`. The check refuses an unlisted value with `APPROVER_FAMILY_UNKNOWN` before any read.
- **FR-030** (BP-GRANT-ISSUE-001, BP-GRANT-REVOKE-001): A school MUST be able to name and withdraw its approvers over HTTP at `/access/schools/{school}/approvers`. Only the person FR-020 allows may name or withdraw, after step-up. The school is the one in the path, checked against that person's own live administrator grant there; no body or query field may select or widen it. Each write carries a UUID `intent_id` and an `Idempotency-Key` and is applied once. The routes claim no release admission: in a release runtime they are refused until the operation catalogue admits them.
- **FR-031** (BP-GRANT-ISSUE-001): A nomination sent with no start MUST start at the database time read under the school grant lock, and a retry of it MUST return the first result. A start that is given stays subject to FR-023.
- **FR-032** (BP-GRANT-ISSUE-001): The person FR-020 allows (no step-up needed to read) MUST be able to list that school's nominations, keyset-paged at 25 by default and 100 at most, each with its state at the database time (scheduled, active, ended or withdrawn). No row of another school or tenant appears.
- **FR-033** (BP-GRANT-ISSUE-001): A module that writes on the answer of the approval check MUST ask through the in-transaction form, which refuses a call without a transaction (`APPROVER_TRANSACTION_INVALID`) and a tenant other than the caller's.

### One reader of a school capability (FR-072)

Added 2026-12-23: module bindings on dev connect a permission to a source that refuses everyone, because nothing answers whether a person holds a capability at a school.

- **FR-072 (one reader)**: The backend MUST have one reader answering whether person P holds capability C at school S of tenant T at one instant, from the grant store (`access_grants` and `access_grant_revocations`). It answers yes only for a C listed in the closed school-capability catalogue, and only through a row of that tenant, that school (scope SCHOOL) and that person, status `ACTIVE`, started and not ended at the instant, with no revocation fact, which either carries a school role whose closed list holds C, or is a named grant: no role, not delegable, and C in its operations. P MUST be a staff member of S. Nothing is cached. An unlisted id, a school approver nomination among them, is never answered.
- **Staff membership**: P is a staff member of school S of tenant T when S is an operational leaf school of T (type school, active, not archived, with an active school record, and any parent an active root group of T), P's profile is live in T (not archived, status active or unset), and P holds at S a live staff role grant (school administrator, teacher, finance preparer or finance approver) under the same window, status and revocation conditions. A role label row is not membership, nor is a guardian or learner role. An ended or revoked role grant ends membership, so named grants stop answering. The issue route uses the same proof for grantee and issuer.
- **Second factor**: where the catalogue or every holding row requires a second factor, the reader MUST NOT answer yes unless the caller says one was verified; it refuses with `SECURITY.STEP_UP.REQUIRED`, so the caller can demand step-up. Each caller derives that answer from the session of the request, never from a client value. The reader takes no lock: a write decided on its answer can race a revocation.
- **The caller**: the person given is the real actor. The route form of the reader takes tenant and person from the authenticated request, refuses an impersonated request before any read (feature 05 FR-016) and refuses a person who does not hold C with `OPERATION.NOT_PERMITTED`.
- **What it never does**: it never reads a role label (the role of a `user_roles` row, token claims) or the stored operation copy of a role row; no administrator of the school holds a capability for being one; it never answers from another tenant, a sibling school, a tenant-wide or a platform row; never admits an ended, revoked or not-yet-started grant, a holder who is not a staff member of the school, or a school that is not an operational leaf. A row limited to purposes is not held, because the reader is given no purpose. It is not the authority for a tenant owner, a platform operator or a per-record right (assigned course, guardian relationship, record ownership). It does not judge duty pairs, which are refused at issue. This clause binds no module to it and adds no capability to any role.
- **AS-SC1**: A live role grant whose list holds C, and a live grant with no role that names C, are each answered yes; an administrator of the school with no grant naming C is answered no.
- **AS-SC2**: Each condition of FR-072 has a case answered no that is answered yes when that one condition is removed.
- **AS-SC3**: A second-factor row refuses with `SECURITY.STEP_UP.REQUIRED` without the factor and admits with it; the route form reads for the request's own subject and reads nothing for an impersonated one; a revocation is seen by the next call.

### Named school capability grants (FR-080 to FR-088)

PROVISIONAL: decided for dev by the CTO session, supervisor ruling 2026-12-23; the owner confirms before main (`docs/product/owner-decisions/OWNER-GRANT-001-PROVISIONAL-20261223.md`, ledger row BM-033). These clauses write the rows FR-072 reads.

- **FR-080 (closed catalogue)**: A capability MUST be granted only when the closed catalogue lists it, with its spec line, its second-factor condition and its duty pairs. Any other value (an unlisted capability, a wildcard, a role label, a grant-management operation, a role operation other than the one named under "Who may create a grade level", an approver operation) MUST be refused before any read or write. The catalogue enables no operation and admits nothing to a release.
- **FR-081 (grant shape)**: A capability grant is one `access_grants` row: no role, `operations` naming exactly that capability, scope SCHOOL of one active leaf school, not delegable, no purpose, the catalogue's second-factor condition, and a window that ends after it starts and does not start in the past. The window is at most 366 days and never runs past the end of the issuer's own school-administrator appointment where that has one (the latest end among the issuer's live appointments at the school; none if any has no end). Ends are compared as instants. Either excess is refused with `CAPABILITY_GRANT_WINDOW_INVALID` and writes nothing. No tenant-wide grant exists. The founding sign-up also writes such grants, with no end ("Founder set-up grants" below).
- **FR-082 (issuer)**: Only a current school administrator of that exact school, active, stepped up and not impersonating, MUST be able to grant or withdraw, re-checked under the school grant lock; never for themselves. Being the tenant owner or a platform operator gives no right here.
- **FR-083 (grantee)**: The grantee MUST be a staff member of that school by FR-072 staff membership (a live staff role grant there; a role label row is not read). The issuer MUST pass the same proof besides holding the school-administrator grant.
- **FR-084 (duties)**: A grant MUST be refused when the person holds or is scheduled to hold, at that school or tenant-wide, a duty forbidden beside the capability (the catalogue pairs, in either order, and the recorded and published rules), under the person duty lock. Some pairs are with a school approver family: the same rules refuse naming that approver for a person who holds the drafting capability. A person holds at most one live or scheduled grant of one capability at one school. A person holding more live grants than the duty check reads (200) is refused further grants, and the refusal says so.
- **FR-085 (history)**: A grant and its withdrawal each append an event and an audit row with the reason; a withdrawal appends a revocation and never rewrites the grant row; a grant is withdrawn once; a retried intent returns the first result and a changed request under the same intent is refused. A scheduled exit ends every named capability grant of the leaver, `payroll.recovery` included, and a rejoining person holds none of them. Open conflict for the owner: feature 29 FR-018 says restricted recovery authority persists despite exit (ruled 2026-12-23: it ends here until the owner decides).
- **FR-086 (routes)**: `POST /access/schools/{school}/capabilities` and `POST /access/schools/{school}/capabilities/{id}/withdrawals` serve it. The school is the one in the path. Each write needs the role-grant step-up (password and code), a UUID `intent_id` and an `Idempotency-Key`. The step-up MUST be looked up under the session id it was written under, the web session's and not the identity provider's, by the one function the step-up route, the elevation guard and this route share. One step-up serves one school: the first it is used for. A Bearer caller is refused, because its re-auth proof is a password alone. A release runtime refuses both until the operation catalogue admits them.

- **FR-087 (PROVISIONAL: the holder is not named)**: For each capability listed here no spec sentence names who holds it (its citation is an API line naming the capability, a line naming only the act, or there is none), and the act is inside one school (supervisor ruling 2026-12-23): the school administrator MAY grant it under FR-080 to FR-086; it is never a role default. Tenant-wide, cross-school and platform acts stay refused. Listed (100): `academic.level.read`, `academic.level.write`, `academic.subject.read`, `academic.subject.write`, `alumni.comms.emergency`, `alumni.community.link`, `alumni.directory.read`, `alumni.directory.search`, `alumni.event.create`, `alumni.event.media.publish`, `alumni.event.policy.manage`, `alumni.event.thanks.author`, `alumni.event.update`, `alumni.invite`, `alumni.job.moderate`, `alumni.job.post`, `alumni.newsletter.approve`, `alumni.newsletter.compose`, `alumni.story.publish`, `assignment.extend`, `assignment.grade`, `assignment.lateness.review`, `assignment.publish`, `communication.dispatch`, `department.manage`, `department.read`, `employment.assessment.record`, `employment.clock.manual`, `employment.leave.decide`, `employment.leave.read`, `employment.schedule.publish`, `employment.terms.change`, `employment.terms.notice`, `employment.timesheet.approve`, `employment.timesheet.prepare`, `facility.workorder.complete`, `facility.workorder.manage`, `finance.correction.append`, `finance.correction.approve`, `finance.export.generate`, `finance.export.retrieve`, `finance.fund.allocate`, `finance.fund.correct`, `finance.plan.agree`, `finance.policy.threshold`, `finance.report.view`, `finance.settlement.allocate`, `finance.settlement.record`, `ict.device.correct`, `ict.device.custody.list`, `ict.device.list`, `ict.device.register`, `ict.integration.apply`, `ict.integration.list`, `ict.integration.propose`, `ict.integration.review`, `ict.inventory.read`, `ict.inventory.write`, `ict.service.list`, `ict.service.read`, `ict.service.register`, `ict.service.update`, `ict.service.write`, `ict.ticket.assign`, `ict.ticket.close`, `library.catalogue.write`, `library.copy.write`, `library.fine.assess`, `library.licence.write`, `library.loan.commit`, `library.loss.correct`, `library.loss.record`, `library.loss.review`, `library.reserve`, `library.return.record`, `mentorship.report`, `mentorship.review`, `payroll.approve`, `payroll.export`, `payroll.input.admit`, `payroll.payment.initiate`, `payroll.prepare`, `payroll.reconcile`, `payroll.recovery`, `progression.appeal.review`, `progression.batch.apply`, `progression.correct`, `progression.reasons.read`, `progression.reenter`, `recruitment.application.review`, `recruitment.conversion.complete`, `recruitment.decision.record`, `recruitment.interview.score`, `recruitment.protected-evidence.read`, `recruitment.requisition.publish`, `security.incident.record`, `security.incident.review`, `security.round.record`, `security.visitor.record`, `webhook.replay`.

- **FR-088 (PROVISIONAL: addendum, ledger BM-155)**: The school administrator MAY also grant each capability listed here under FR-080 to FR-086, for a record or act inside one school (supervisor ruling 2026-12-23); none is a role default. For these the cited line names the act and no holder, so the administrator chooses: `CLINICAL_CONTENT_READ`, `CLINICAL_ENCOUNTER_CREATE`, `CLINICAL_ENCOUNTER_LIST`, `CLINICAL_ENCOUNTER_READ`, `CLINICAL_MEDICATION_ORDER_LIST`, `CLINICAL_MEDICATION_ORDER_READ`, `clinical.billing_catalogue.configure`, `clinical.billing_payer.record`, `institution-model.communication.dispatch`, `lms.quiz.accommodation.record`, `tertiary.registration.prepare`, `timetable.exception.record`, `timetable.policy.configure`, `timetable.publish`, `timetable.utilization.read`, `timetable.view`, `timetable.withdraw`. For `tertiary.office.policy.record` the cited line names the selected office policy and states no act of recording one; no route records it, and none MUST bind it before the policy is confirmed to be per school. Listed (56): `CLINICAL_CONTENT_READ`, `CLINICAL_ENCOUNTER_CREATE`, `CLINICAL_ENCOUNTER_LIST`, `CLINICAL_ENCOUNTER_READ`, `CLINICAL_MEDICATION_ORDER_LIST`, `CLINICAL_MEDICATION_ORDER_READ`, `TERTIARY_DRAFT_DELEGATE`, `TERTIARY_REGISTRATION_ADD`, `TERTIARY_REGISTRATION_CORRECT`, `TERTIARY_REGISTRATION_DROP`, `TERTIARY_REGISTRATION_SUBMIT`, `TERTIARY_REGISTRATION_SWAP`, `TERTIARY_REGISTRATION_WITHDRAW`, `boarding.departure.record`, `boarding.handover.record`, `boarding.leave.approve`, `boarding.occupancy.record`, `boarding.placement.record`, `boarding.return.record`, `boarding.roll_call.record`, `boarding.welfare.read`, `boarding.welfare.record`, `clinical.billing_catalogue.configure`, `clinical.billing_payer.record`, `communication.outbox.read`, `counseling.case.read`, `counseling.disclose.authorize`, `counseling.disclose.request`, `counseling.note.read`, `counseling.note.write`, `counseling.plan.write`, `counseling.referral.create`, `counseling.safeguarding.hold`, `counseling.safeguarding.read`, `counseling.safety.act`, `employment.capture.configure`, `employment.transition.record`, `institution-model.communication.compose`, `institution-model.communication.dispatch`, `lms.assignment.author`, `lms.quiz.accommodation.record`, `record-boundaries.report-card.issue`, `record-boundaries.report-card.reissue`, `staff.directory.read`, `tertiary.office.policy.record`, `tertiary.registration.prepare`, `timetable.draft`, `timetable.exception.record`, `timetable.policy.configure`, `timetable.publish`, `timetable.utilization.read`, `timetable.view`, `timetable.withdraw`, `transcript.issue`, `transcript.prepare`, `transcript.request.read`.

- **FR-089 (PROVISIONAL: retired ids, ledger BM-155)**: An id once issuable and since removed is kept in a closed list in the catalogue. The withdraw route MUST accept a stored grant of one, so that it can be ended through the product. A retired id MUST never be issued and MUST never count as held, by the reader, the projection or a school read. The feature 48 staff ids `alumni.contribution.accept`, `.schedule`, `.verify` and `alumni.event.accommodation.record`, `.attendance`, `.operate`, `.thanks.dispatch` are not retired, because dev's feature 48 doors use them. Retired (16): `alumni.outcomes.employment.read`, `alumni.outcomes.geography.read`, `alumni.outcomes.regulator.correct`, `alumni.outcomes.regulator.submit`, `finance.governance.fund.draft`, `finance.governance.fund.publish`, `finance.governance.fund_policy.draft`, `finance.governance.fund_policy.publish`, `finance.governance.provider.draft`, `finance.governance.provider.publish`, `finance.governance.provider_policy.draft`, `finance.governance.provider_policy.publish`, `privacy.case.read`, `privacy.erasure.approve`, `privacy.erasure.execute`, `privacy.hold.write`.

- **FR-090 (PROVISIONAL: boarding, ledger BM-155)**: Feature 06 asks for separate boarding capabilities and gives no ids (06:221); FR-088 lists nine under `boarding.`, one per act and one for reading welfare records. The dormitory assignment check of feature 06 stays: a school grant is ADDED to it and never replaces it, so nobody acts or reads outside their dormitories (06:220, 06:222). No route asks these ids yet. Today placement, occupancy and welfare have an assignment check; roll call, leave decision, departure, handover and return are gated by role lists.

- **AS-CG1**: A stepped-up administrator of school A grants a listed capability to a member of A, and the FR-072 reader then answers yes for that person at A and no at school B.
- **AS-CG2**: Each of these is refused and writes nothing: granting to oneself; a person not live in the school; another school by A's administrator; a tenant-wide scope; an unlisted capability; no step-up; an impersonated session; a second capability forming a forbidden pair, in either order; a window without an end or starting in the past; a second live grant of the same capability.
- **AS-CG3**: After withdrawal, after the window ends and after a scheduled exit, the reader answers no and the history remains. A rejoining person holds no grant the exit ended.
- **AS-CG4**: Each is refused: an end more than 366 days out or past the issuer's appointment; the same step-up at a second school; a Bearer caller; an administrator of another school who is only staff here.
- **AS-CG5**: A named grant alone is not tenant membership. No generic grant route revokes, reinstates or narrows a capability grant.

### Named grant screen reads (FR-095 to FR-097)

PROVISIONAL with FR-080 to FR-086. The screen where a school administrator grants and withdraws named capabilities reads three lists. All three are admitted like the issuer of FR-082 without the step-up: a current school administrator of that exact school, active, a live staff member of it and not impersonating. Every page holds at most 100 entries, and its cursor is bound to the tenant, the school, the list and its filters: a cursor minted for anything else is refused like a forged one and reaches no query.

- **FR-095 (catalogue and labels)**: `GET /access/schools/{school}/capabilities/catalogue` lists each capability of the closed catalogue with a plain English label, its module group, its second-factor condition and the capabilities FR-084 forbids beside it. Every catalogued id MUST have a label and a group. A label says what the person will be able to do, never the id, and no more than the cited spec line.
- **FR-096 (named grants)**: `GET /access/schools/{school}/capabilities/grants` lists the named capability grants of that school (rows with no role naming one catalogued capability), all of them or one person's: id, capability, person id and display name, window, who granted, state and withdrawal. Role grants and approver nominations are not listed.
- **FR-097 (grantable people)**: `GET /access/schools/{school}/capabilities/people` lists the people FR-083 allows (a live staff role grant at that school, active profile), the caller left out, each with id and display name only, narrowed by a name search.
- **AS-CG4**: An administrator of school A lists A's catalogue, named grants and grantable people; an administrator of school B, another tenant, a non-administrator, an administrator who is not staff and an impersonated session read nothing of A.
- **AS-CG5**: A role grant, a nomination, a sibling school's grant and a person who holds only a role label appear in none of the lists.

### List forms of the reader (FR-072a)

- **FR-072a (lists)**: The reader MUST also answer, for one person of one tenant, the schools where a capability is held, and the catalogued capabilities held at one school. Each school and each capability in an answer is decided by the reader of FR-072; neither form caches, and an id outside the catalogue is never answered. More than 200 candidate schools, or more than 1000 rows at one school, answers none and logs `school_capability_list_over_bound_total`, so a refusal at that size leaves a trace. The school list refuses with `SECURITY.STEP_UP.REQUIRED`, naming no school, only when no school holds the capability without a second factor and one would with it. The capability list leaves out an id that needs a second factor the caller has not proved.
- **AS-SC5**: The school list answers each school where the capability is held and not a sibling school without the grant, another tenant's school, a school whose grant ended or one where the person's staff role grant ended.
- **AS-SC6**: The capability list answers the catalogued ids held at that school only; none for an administrator without a named grant; a revoked grant is gone at the next call.

### Display form of the reader (FR-072b)

- **FR-072b (display only)**: The reader MUST also answer which catalogued capabilities a screen may show a person at one school: the capability list of FR-072a with those needing a second factor included. It is never an admission decision; admission stays the reader of FR-072, which demands the step-up. Only the capability projection adapters may use it.
- **AS-SC7**: A capability that needs a second factor is shown and still refused by the reader without the factor; no production file but the two projection adapters imports the display form.

### Grade level and academic year on a school grant (brief b1229, item 3)

PROVISIONAL: build default under brief b1229 (2026-12-29); the owner confirms before main.

A grant-only school administrator needs an academic year and a grade level before a class section exists. Academic year creation is already a grant route (`POST /academic/calendar-years`, `BP-ACADEMIC-CALENDAR-001`, INV-TENANCY-098).

- **AS-YG1**: Over HTTP, a person with no role label and a live administrator grant creates an academic year; without the grant, or with only a teacher grant, the request is refused and nothing is written.

**Who may create a grade level (PROVISIONAL, CTO 2026-12-30; the owner confirms before main).** Only the holder of a stored named grant of `BP-ACADEMIC-LEVEL-001` at that school. A named grant of `BP-ACADEMIC-LEVEL-001` is the one exception to FR-080's refusal of a role operation: the closed catalogue lists it (second factor NONE; the grant itself needs the step-up and is never to oneself, FR-082), and lists no other role operation. Both `POST /academic/grade-levels` and `POST /classes/grade-levels` admit only that grant: no role label, no `school_administrator` role grant, no support session. The school written is the granted one: the body's `organization_id`, or the person's single granted school when the body names none; a null or ungranted school writes nothing. So that the holder can reach the screen, `GET /academic/grade-levels` also admits that same named grant, scoped to the granted schools, beside its existing readers.

- **AS-YG2**: Over the real grant route, a stepped-up school administrator gives `BP-ACADEMIC-LEVEL-001` to a staff member who has only `access_grants` rows; that person creates the first grade level of the school and lists it. The administrator cannot give it to themselves, and the grant route refuses without the step-up.
- **AS-YG3**: Both create routes and the list refuse: no grant, only a role label, only a `school_administrator` role grant, a grant at a sibling school, a withdrawn grant and a support session; nothing is written.

### Grade levels screen: catalogue rows and the two reads (brief b1231, defaults 19 and 22)

PROVISIONAL: build default under brief b1231 (2026-12-31); the owner confirms before main.

- **AS-GL1 (rows)**: `GET`, `POST /academic/grade-levels` and `GET`, `PATCH`, `DELETE /academic/grade-levels/:id` MUST each have a release catalogue row citing its own pending requirement id (ledger BM-242), on no release list and `deny_only`, so a release-restricted runtime refuses it even with the operation id admitted. The rows enable nothing.
- **AS-GL2 (class grade-level read)**: `GET /classes/grade-levels` MUST also admit a stored grant of `BP-ACADEMIC-LEVEL-001`, answering only the levels of the granted schools. No grant, a withdrawn grant, another tenant's grant and a support session are refused.
- **AS-GL3 (academic year read)**: `GET /academic/years` MUST also admit a stored grant of `BP-ACADEMIC-LEVEL-001` at a school of the session tenant. A year names no school, so the holder reads the tenant's years, as every existing reader does. No grant, a withdrawn grant, another tenant's grant and a support session are refused. It admits no write.
- **AS-GL4 (from the menu)**: A founder holding the founding set-up grants MUST be offered the "Grade Levels" menu entry, open the screen from it and create a grade level there. The server half is AS-FS1.

### Founder set-up grants (brief b1231)

PROVISIONAL: CTO ruling, brief b1231 (2026-12-31); the owner confirms before main.

**Who is issued them.** The founding sign-up issues the founder, in the same transaction that creates the school, one stored named grant (FR-081 shape: no role, one operation, that school only, not delegable, no purpose, second factor NONE) for each act of this CLOSED list:

| Set-up act | Capability id | Read by a route today |
| --- | --- | --- |
| Grade levels, and the grade-level list | `BP-ACADEMIC-LEVEL-001` | Yes: the two creates and `GET /academic/grade-levels` |
| Calendar years and terms, and their lists | `BP-ACADEMIC-CALENDAR-001` | No: stored only; the founder's role grant admits |
| Cohorts and sections, and their lists | `BP-ACADEMIC-COHORT-001` | No: stored only; the founder's role grant admits |
| Staff invitation | `BP-INVITATION-ISSUE-001` | No: stored only; the founder's role grant admits |

A named grant adds nothing to the list by being stored. An id with "No" is not in the closed catalogue (FR-080), so no reader answers for it and nobody can be given it through the grant routes. A reader added for one of them MUST NOT admit a publication or an approval. NOT issued: anything the spec asks two people for, publishing, approving, money, permissions of other people, records of learners.

**Issuer and evidence.** The issuer is the platform's sign-up service: `granted_by` and the issue event's actor are the effective sign-up policy version's id, never the founder, and the issue event's reason names the sign-up. The window has no end (the exception to FR-081's end date: the founder's role grant has none). The database refuses any other named grant from that issuer.

**Existing schools.** A one-time, replay-safe back-fill in migration `20261230012400` gives the same list to the only administrator of a school: an active leaf school where exactly one live profile holds a live `school_administrator` role grant, and only for an act that person has never had a named grant of (a withdrawn one is not issued again). A school with two or more administrators is not back-filled: one gives the other the grant through FR-082.

- **AS-FS1**: After the founding sign-up the founder, who has only `access_grants` rows, creates the first grade level of the new school over the real routes and lists it, and `GET /me/capabilities` offers `BP-ACADEMIC-LEVEL-001`.
- **AS-FS2**: A second administrator of that school who holds only the role grant is refused the create; so is the founder at another school and in a support session; nothing is written.
- **AS-FS3**: A person holding only the founder's named grants is refused every publication and approval route.
- **AS-FS4**: The back-fill run twice over the replayed chain grants once, gives nothing to a school with two administrators, a revoked or ended role grant, or a non-leaf organization, and changes no existing row.

### Tertiary and TVET sources bound to the reader (FR-072c, PROVISIONAL)

PROVISIONAL (roadmap item 43, 2026-12-29; safest default on each open point; the owner confirms before main).

- **FR-072c (stored source)**: The tertiary offering, academic-structure and TVET placement grant sources MUST answer from the reader of FR-072 for the resource's school and the real actor. A second factor counts only when derived from the session of the request; a source that is not given the request passes none, so it admits only capabilities the catalogue lists without one. The TVET source MUST NOT grant `placement.assessment.record` for an assessor-role scope, which the reader cannot express. The examination source stays deny-all: its port names no school and its acts are tenant-wide.
- **Route door**: on a route that declares a school-grant capability, a signed-in person whom the role door refuses MAY pass when the reader holds that capability for them at one or more schools; the request's school scope is exactly those schools, a named school outside them answers not found, and every other check of the role door (session, tenant, impersonation) still applies. A route that declares none is unchanged.
- **AS-SC8**: Over the real route a person with `access_grants` rows only (no `user_roles` row) is admitted by a live named grant at the school.
- **AS-SC9**: The same request is refused for a sibling school, after revocation, with no named grant, and, for a second-factor capability, without an elevated session.

### Class section creation on a school grant (FR-095)

PROVISIONAL: build default under brief b1229 (2026-12-29); the owner confirms before main.

- **FR-095 (class create admission)**: Where the role gate would refuse `POST /classes`, a live school_administrator grant holding `BP-ACADEMIC-COHORT-001` at the active leaf school named by `organization_id` MUST admit, and the request school scope MUST be exactly that school. No role label row is needed. Membership alone (a teacher or finance grant), a grant at another school, an ended, scheduled or revoked grant, an impersonated session and a missing or malformed school MUST be refused as before. The role-label path MUST be unchanged, and no other route admits by this declaration.

- **AS-CC1**: A person with no role label and a live administrator grant at school A creates a class at A; its default section is one the learner batch options of A offer.
- **AS-CC2**: Each of these is refused and writes nothing: a teacher grant at A; no grant; an ended, scheduled or revoked grant; school B; an unknown school; no school; an impersonated session.
- **AS-CC3**: The label path keeps its answers (`classes.controller.spec.ts`, `roles.guard.spec.ts`): a label administrator creates, a label teacher is refused.

### Module grant sources bound to the reader (FR-073)

- **FR-073 (bound source)**: A module grant source bound to the stored named grants MUST answer only through the reader of FR-072, at the school the request names; a request that names no school is refused, and an impersonated request is refused before the read. Bound: the communication source (`COMM_CAPABILITY_GRANTS`) in the communication, SMS, notification, messages and head-of-department modules; the department source (`DEPARTMENT_CAPABILITY_GRANTS`) in the departments module. Today only `communication.message.send` is asked with a school by a caller whose operation a school may grant.
- **AS-SC4**: On a send step of the communication module, a stored named grant admits; no grant, an administrator with no named grant, a sibling school, another tenant, an ended or revoked grant and an impersonated request are refused.
- **Grant-only sender**: sending a message (`POST /communication/messages`) and editing a sent one (`PATCH /communication/messages/:id`) MUST admit an active person who holds the stored grant and has no `user_roles` row, at exactly the schools the grant names: the label check admits first, and only when it refuses is the grant read. A request that names another school or tenant, an impersonated request and a principal with no tenant are refused. Role labels MUST NOT admit on this path; a label the person does hold still narrows the send through the tenant's role matrix. PROVISIONAL (owner question): the role matrix is keyed by role label, so a person with no label has no matrix row, daily limit or approval step. The draft, email-relay and notification routes that ask the same capability are not opened by this clause: their records or recipient resolution still rest on role labels.
- **AS-SC12**: With no `user_roles` row: a grant holder sends a message and then edits it; no grant, a sibling-school grant, a revoked grant and an impersonated request are refused; a holder with a matrix-denied label is still refused by the matrix.
- **School of a send**: a send granted at a school MUST reach only that school. Every person a send names (recipients, the notified person, the student of a parent message) and every stored recipient of a draft being sent or a message being edited MUST be a student, staff member or guardian of it; one outside, or one unknown, refuses the whole send and nothing is written or queued. The school is the one the grant was asked for, never a value of the request.
- **AS-SC13**: On each send route, a person, student, draft recipient or message recipient of a sibling school is refused, and a mixed list is refused whole.
- **School of a department record**: a department granted at a school MUST stay inside it. A head of department named on a write MUST be a staff member of the department's school, else 404 and nothing is written; the statistics and the member list count and show rows of the granted schools only, and grades and assessments written with no school are counted until their writers set it. A department MUST NOT move to another school while its head, a member, a staff record naming it (by id or by name), a head assignment or a delegation is of a person who is not staff there, or while a live grade or assessment under its subjects belongs to another school or to none: 409 and nothing is written, checked on the write's transaction with the department row locked.
- **AS-SC14**: On each department route that takes or shows a person or a school-bearing row, a sibling-school head is refused on create, bulk create and update, and sibling-school members, grades and assessments are neither shown nor counted.
- **Marks stay with their school**: every read or review of grades and assessments that reaches them through a subject or a department MUST decide by each row's own school (its `organization_id`, else its class's school; a row with neither is read by none), at read time: a reviewer sees and verifies only rows of a school where they hold the review capability and where the role narrowing admits them, whichever school the department sits in today. A department id is one id in either letter case.
- **AS-SC10**: After a department moves, marks the old school enters are shown to and verified by its own reviewer and by no reviewer of the new school.
- **The school that owns an assessment**: an assessment is reviewed, published and released only by the school that owns it: its stored school and the school of its class MUST agree, and one that disagrees is read by none. An assessment MUST NOT be re-pointed to a class of another school (refused). A release acts on grades, so it is refused while any live grade of the assessment belongs to a school outside the releaser's, and every grade write of a publish or a release carries the grade's own school.
- **AS-SC11**: A re-point to another school's class is refused and the owning school still publishes; one grade of another school refuses the release to both; a stored school that disagrees with its class is published by neither.
- **Limits, known** (PROVISIONAL): the old school's reviewer capability list does not name a department that moved, so no picker offers it; a department with no school shows no assessment coverage; a subject shared by several schools has each mark reviewed by the mark's own school, not the department's.

### Class section creation on a school grant (FR-095)

PROVISIONAL: build default under brief b1229 (2026-12-29); the owner confirms before main.

- **FR-095 (class create admission)**: Where the role gate would refuse `POST /classes`, a live school_administrator grant holding `BP-ACADEMIC-COHORT-001` at the active leaf school named by `organization_id` MUST admit, and the request school scope MUST be exactly that school. No role label row is needed. Membership alone (a teacher or finance grant), a grant at another school, an ended, scheduled or revoked grant, an impersonated session and a missing or malformed school MUST be refused as before. The role-label path MUST be unchanged, and no other route admits by this declaration.

- **AS-CC1**: A person with no role label and a live administrator grant at school A creates a class at A; its default section is one the learner batch options of A offer.
- **AS-CC2**: Each of these is refused and writes nothing: a teacher grant at A; no grant; an ended, scheduled or revoked grant; school B; an unknown school; no school; an impersonated session.
- **AS-CC3**: The label path keeps its answers (`classes.controller.spec.ts`, `roles.guard.spec.ts`): a label administrator creates, a label teacher is refused.

### Staff creation on a school grant (FR-096)

PROVISIONAL: build default under brief b1229 (2026-12-29); the owner confirms before main.

- **FR-096 (staff create admission)**: Where the role gate would refuse `POST /staff`, a live school_administrator grant holding `BP-INVITATION-ISSUE-001` (the create invites an account) at the active leaf school named by `organizationId` MUST admit, and the school written MUST be exactly that school. No role label row is needed and no label lookup may answer for the caller on this path. A grant-admitted caller may name only the staff role `teacher`. Membership alone (a teacher or finance grant), a grant at another school or tenant, an ended, scheduled or revoked grant, an impersonated session and a missing or malformed school MUST be refused. Every other rule of the create (data class, hire date, seat, identity custody) is unchanged. The role-label path MUST be unchanged.
- **Re-authentication (PROVISIONAL, open)**: the grant path asks for no recent re-authentication, like the label path on `POST /staff`. The invitation issue route does ask for it with the same capability (`RecentReauthGuard`). This is not the stricter option; the owner settles it before a create can succeed on current wiring.
- **Staff import**: `POST /import/bulk/*` is NOT admitted by any grant; it stays with the role label `admin` until its job routes can name a school (open).

- **AS-SG1**: A person with no role label and a live administrator grant at school A passes admission on the real route; under the current release posture (no signed staff data-class profile) the create is then refused by the hire-date rule and writes nothing.
- **AS-SG2**: With a profile admitting `employment_terms`, the same person creates a teacher's staff row at A.
- **AS-SG3**: Each of these is refused and writes nothing: a teacher grant; no grant; an ended, scheduled or revoked grant; a grant in another tenant; school B; an unknown school; a school of another tenant; no school; two different schools in one request; a staff role other than teacher; an impersonated session.
- **AS-SG4**: The label path keeps its answers: a label administrator creates, a label teacher is refused.

### School set-up doors on a school grant (FR-096, FR-097)

PROVISIONAL: build default under brief b1229 doors 2 (BM-263, BM-264, 2026-12-30); the owner confirms before main.

Who may act: the school administrator of the school, through a live grant holding `BP-ACADEMIC-LEVEL-001`.

- **FR-096 (set the institution level)**: `PUT /organization/institution-level` MUST set `schools.level` of the school named by `organization_id`, admitted only by a live grant holding `BP-ACADEMIC-LEVEL-001` at that school; a role label admits nobody. The value MUST be one of the closed institution levels. The write sets an unset level once, under the tenant and school predicates, with one audit row in the same transaction; the same value again answers the same result and writes nothing; a different value MUST be refused as a conflict and change nothing.
- **FR-097 (create a grade level)**: `POST /classes/grade-levels` and `POST /academic/grade-levels` admit only a stored named grant of `BP-ACADEMIC-LEVEL-001` at the school (see "Who may create a grade level"): a `school_administrator` role grant or a role label no longer admits either create. The level is written to exactly the granted school and tenant. No other grade-level route changes by this declaration. PROVISIONAL: CTO ruling, brief b1231 (2026-12-31); the owner confirms before main.

- **AS-SD1**: A person with no role label and a live administrator grant at school A sets A's level to `primary`; the calendar draft institution check of A then passes.
- **AS-SD2**: The same person, holding a named grant of `BP-ACADEMIC-LEVEL-001` at A, creates grade level `G4` at A; the cohort publish level check of A then accepts `G4`.
- **AS-SD3**: Each of these is refused on both routes and writes nothing: a teacher grant; no grant; an ended, scheduled or revoked grant; a sibling school; another tenant's school; an impersonated session; a missing school.
- **AS-SD4**: A second, different level for A is refused as a conflict and the stored level is unchanged.
- **AS-SD5**: A release-restricted runtime refuses both routes with nothing admitted.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0128-001`, `BP-BLUEPRINT-0135-001`, `BP-BLUEPRINT-0138-001`, `BP-BLUEPRINT-0142-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-CUSTOM-ROLE-COMPOSITION-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-GRANT-ISSUE-001`, `BP-GRANT-NARROW-001`, `BP-GRANT-REVOKE-001` | ATOMIC_REQUIREMENT / PILOT_TEMPLATE_UNAPPROVED | 001..004, 007..013 | 005..006 |

---

## Assumptions

- The graph binds this package to eight requirements and 18 acceptance entries. "Principal" here is the canonical authorization subject (CLAUDE.md "canonical principal/authorization model"), not only the school-principal role; the school-principal portal pages in the write set are consumers whose visible actions must derive from capabilities.
- FIRST_SCHOOL_PORTAL_V1 (a DRAFT, unapproved proposal whose activation state is `NOT_LISTED`) proposes `BP-GRANT-ISSUE-001` and `BP-GRANT-REVOKE-001` for enablement (list A rows 13 and 14) under OWNER-GRANT-001 option A: exactly five roles - platform operator, school administrator, teacher, finance preparer, finance approver - plus an exam officer only if LB-07 records a moderation stage; roles are labels, authority is per operation, scope and effective dates with no wildcard or rank. `BP-GRANT-NARROW-001` is a list B candidate recommended disabled ("revoke and reissue instead").
- The four Blueprint controls (0128, 0135, 0138, 0142) are full-scope control prerequisites that this package proves for every enabled operation (a design choice recorded here, since the profile's control list does not name them); `BP-CUSTOM-ROLE-COMPOSITION-001` is a full-scope row; custom roles are not enabled in V1 (the five-role catalogue is fixed).
- Current code authorizes mostly by role label and rank ceilings (`user_roles.role`, `assertInviterCanGrant`, `role-mutation-policy.ts`, `revoke-role-ceiling.ts`). The target model is operation/scope/effective-date grants; migration from the current model is a D3 task and is recorded as OPEN in Blueprint Reconciliation C1.
- Operation and capability vocabulary is defined in the backend, published via OpenAPI/the accepted release contract and consumed by both web and Flutter; neither client defines a role hierarchy (CLAUDE.md rule 10).
- Catalogue operation ids are assigned by LB-09; paths below are proposals alongside current neighbouring routes.

## Edge Cases

- A grantor's own authority is revoked or narrowed between preparing and submitting a grant: the grant is refused as stale-grantor.
- Two administrators issue the same grant at once, or conflicting grants (teacher and finance preparer duties): one provenance-bearing grant or a typed conflict; forbidden duty combinations (for example finance preparer plus approver on the same ledger) are refused.
- A grant effective in the future or already expired: not active before its start or after its end; time is evaluated at the server at the protected boundary.
- A principal switches school or tenant mid-session: capabilities are re-derived; nothing carries over.
- Group-root authority: a root grant never implies leaf-school operation grants (ADR-006).
- A role label is renamed or reordered: no authority changes because none comes from labels.
- A queued job or event created before revocation fires after it: the handler re-checks and denies new work.
- Reinstatement races a revocation: the later effective transition wins by versioned compare-and-set; the other sees a typed conflict.
- Offboarded staff still hold a cached token: the next protected boundary rejects it regardless of token expiry.
- A custom role composes a grant forbidding a safeguarded purpose with an allowing grant: the explicit denial wins.
- The MFA/step-up condition is removed from a protected operation by misconfiguration: the operation denies (missing metadata fails closed).

## Authority Sources Outside the First-School Grant List

The first-school grant list (OWNER-GRANT-001 option A, `backend/src/auth/role-grants/first-school-role.catalogue.ts`) stays closed and unchanged. The capabilities below are asserted by routes and services but no first-school role contains them. They resolve through a separate source. Building the source enables, admits and activates nothing.

- **FR-088 (closed map)**: The backend MUST keep one closed map naming, for each capability in the table below, its holder class and scope. A capability in neither this map nor the first-school list resolves to no authority. Role names, rank and administrator standing grant none of them.

| Capability | Holder class | Scope |
| --- | --- | --- |
| `research.ethics.approve`, `research.supervisor.assign`, `research.result.issue`, `research.examiner.appoint`, `research.grant.issue` | SCHOOL_NAMED (one holder family per capability, FR-070) | SCHOOL |
| `school.rename`, `school.create`, `school.archive`, `school.move`, `staff.school.transfer`, `tenant.cancel`, `tenant.slug.claim`, `tenant.domain.claim`, `tenant.lifecycle.read`, `tenant.delete` | TENANT_OWNER | TENANT |
| `profile.claims.read` | PLATFORM_OPERATOR | TENANT (the caller's own verified tenant, or the tenant in the path, FR-052) |
| `profile.claims.check`, `profile.budget.record`, `profile.locale.submit`, `profile.locale.admit`, `ops.signal_inventory.draft`, `ops.signal_inventory.approve`, `release.manifest.draft`, `release.manifest.admit`, `release.manifest.transition`, `release.manifest.read`, `release.cohort.read`, `saas.suspend`, `saas.trial.start`, `saas.catalog.manage`, `saas.catalog.approve` | PLATFORM_OPERATOR | PLATFORM |

- **FR-089 (school-named holder)**: A SCHOOL_NAMED capability passes only on a nomination of that person, for that family, in that tenant and leaf school, made by a different person of that same school, whose window has started and not ended and which is not revoked. Self-naming, an expired or future window, revocation, a sibling school and another tenant are each refused.
- **FR-090 (tenant owner)**: A TENANT_OWNER capability passes only for the person recorded as the owner of that tenant at sign-up (record not ended) who also holds a second-factor step-up for that tenant and capability that is in its window and at most 15 minutes old. An administrator, a platform operator and the owner of another tenant are refused.
- **FR-091 (platform operator)**: A PLATFORM_OPERATOR capability passes only for a live profile with no tenant (FR-052), named for that exact capability by an entry of an operator roster record that verifies against the release boot-policy trust anchors (an unrevoked `OWNER_APPROVER` key, schema `brightpath.platform-operator-roster.v1`). No roster, no anchors, a bad signature, an altered or expired record and a revoked, expired or future entry are each refused. A platform-operator role grant alone confers none of them.
- **FR-044 (no self-approval)**: Where the source is told who drafted the item, an approving capability MUST be refused to that drafter.
- **FR-045 (target binding)**: A source MUST refuse where the enforcement point does not supply the target tenant (or school) and the server cannot derive it from a route that binds it to the caller's verified tenant. It MUST NOT substitute the caller's own tenant for a tenant named in the request path.
- **FR-046 (refusing ports)**: Nominations, owner records, step-ups and the roster are read through ports whose default answers nothing. A port that fails refuses. Public refusal codes stay those of the consumer: `LIFECYCLE.OPERATION.NOT_GRANTED`, `PROFILE.CAPABILITY.NOT_GRANTED`, `RESEARCH.AUTHORITY.MISSING`.
- **FR-047 (release and denial record)**: A source never admits an operation to a release runtime: the release-admission guard refuses these routes until the catalogue admits them. A source refusal is logged with the capability and a closed reason only, never with a person, tenant, school or payload.
- **FR-048 (delete)**: `tenant.delete` gets authority only. Its effect stays refused (`RELEASE.OPERATION.DISABLED`); unpaid tenants are read-only with export.

### Acceptance criteria (FR-044 to FR-048 and FR-088 to FR-091)

- **AS-AC1**: Each mapped capability has one holder class and scope; an unmapped capability is refused; the first-school list is byte-for-byte unchanged.
- **AS-AC2**: A live nomination by another person of the school admits; each FR-089 refusal fails its test when its check is removed.
- **AS-AC3**: The recorded owner with a fresh step-up is admitted; no step-up, a stale one, an administrator, an operator and another tenant's owner are refused.
- **AS-AC4**: A verified roster entry admits; each FR-091 refusal and the drafter's own approval are refused.
- **AS-AC5**: Per capability: the granted holder is admitted, an ungranted caller and a revoked holder are refused with the consumer's code, and a repeated check writes nothing.
- **AS-AC6**: In a release runtime every route that asserts one of these capabilities is refused; a source denial is logged without identifiers.

### Routes, step-up and roster order (FR-049 to FR-054)

These clauses narrow FR-090, FR-091 and FR-045 and are applied with them.

- **FR-049 (step-up purpose and acting request)**: `school.create`, `school.archive`, `tenant.cancel` and `tenant.delete` MUST take the tenant-scope elevation purpose `TENANT_LIFECYCLE`; `saas.suspend`, `saas.trial.start`, `saas.catalog.manage` and `saas.catalog.approve` MUST take the platform-scope purpose `PLATFORM_TENANT_LIFECYCLE`. Every route that asserts one of the eight MUST pass the acting request to the authority check. The owner's step-up (FR-090) MUST be read from the `TENANT_LIFECYCLE` elevation of the acting session only; without a request it is refused. A platform purpose is honoured at use only for a principal that also holds a live platform-operator grant (INV-AUTHZ-044), so a rostered operator needs both to perform a stepped-up operation.
- **FR-050 (tenant in the path)**: The cancellation, deletion-plan and lifecycle-timeline routes MUST refuse with `LIFECYCLE.OPERATION.NOT_GRANTED`, before any read, a path tenant that is not the caller's verified tenant, and MUST ask the source about that tenant. They carry no role-name gate: authority comes from the source alone. The effect of `tenant.delete` stays refused (FR-048).
- **FR-051 (drafter at the approval check)**: The check for a manifest transition MUST resolve the drafter from the stored record (the person who admitted the manifest), and MUST refuse that person, an unknown manifest and an unreadable drafter. A check that is given no drafter for a transition MUST NOT admit.
- **FR-052 (operator tenant parameter)**: A platform operator has no tenant of its own, so the roster holder class MUST refuse a profile that has one. `profile.claims.read` MUST accept the target tenant as a path parameter (a UUID, `GET /profile/claims/tenants/:tenantId`) from a caller with no tenant; no request body or query names a tenant; a caller with a tenant who names another tenant is refused.
  PROVISIONAL (ledger BM-237): on a platform operator route the target tenant is a resource the operator names, not a scope the request claims.
- **FR-053 (roster order)**: A roster body MUST carry a positive integer `sequence` inside the signed bytes. Once a roster verifies, the highest verified sequence and that roster's digest are the mark; a roster below the mark, or another roster at the same sequence, MUST be refused even while unexpired. The mark is read and raised through a port shared by all instances; an unknown mark refuses.
- **FR-054 (profile reads)**: The caller-tenant read and the operator-profile read MUST each be their own query with its own tenant predicate. The caller-tenant read MUST predicate the verified tenant of the acting request; without a request there is no caller tenant and the capability is refused.

- **AS-R2-AC1**: For each route of the eight capabilities, a granted holder with a fresh step-up of the required purpose is admitted; no elevation, the other scope's purpose and a removed request are refused.
- **AS-R2-AC2**: On each tenant-owner route the owner is admitted for their own tenant; another tenant in the path, another person and a role label are refused; delete execution of a granted owner answers `RELEASE.OPERATION.DISABLED`.
- **AS-R2-AC3**: The manifest's admitter cannot transition it; another rostered operator can; an unknown manifest is refused.
- **AS-R2-AC4**: A tenant-less rostered operator reads the named tenant; a tenant caller naming another tenant and an unrostered caller are refused.
- **AS-R2-AC5**: After sequence 2 verifies, sequence 1 is refused while unexpired; an unknown mark refuses.
- **AS-R2-AC6**: The tenancy check reads both profile queries and its recorded debt does not grow.

### Call sites, durable roster order and drafters (FR-055 to FR-059)

These clauses narrow FR-090, FR-044, FR-051 and FR-053 and are applied with them.

- **FR-055 (every owner route passes the request)**: The school rename, school move (the move and its topology read), staff transfer, slug-claim and domain-claim routes MUST pass the acting request to the authority check, so the owner record and the fresh `TENANT_LIFECYCLE` step-up are read for them. Without it they refuse. A route role label only narrows and never grants.
- **FR-056 (durable roster mark)**: The roster mark MUST be kept in a tenant-less, append-only control-plane table that survives a restart and is shared by all instances (row security on, client roles granted nothing), read and raised inside one transaction. Only a write path raises it, and only after the roster signature verified. A read path never writes, and admits only the roster that is exactly the recorded mark: with no mark, a newer roster not yet recorded, an older roster or another roster at the same sequence it refuses.
- **FR-057 (transition route)**: `POST control/manifests/:id/transitions` MUST ask the drafter-aware transition check about its target manifest, and answer `PROFILE.CAPABILITY.NOT_GRANTED` unless it returns true.
- **FR-058 (research source)**: The research capability check MUST also consult the school-named source (FR-089). A recorded current research grant keeps its effect. A source that is absent, fails or answers anything but `true` adds no authority.
- **FR-059 (no approval without a drafter)**: `research.ethics.approve`, `profile.locale.admit`, `ops.signal_inventory.approve`, `release.manifest.admit` and `release.manifest.transition` MUST NOT be admitted by the source unless a stored record names the drafter and the drafter is another person. Where no such record exists the source refuses everyone.

- **AS-R3-AC1**: On each route of FR-055 the recorded owner is admitted after step-up, and is refused with no elevation or when the request is not passed.
- **AS-R3-AC2**: After a restart an older roster, a different roster at the same sequence and an unreadable mark are refused; a read never writes a mark; client roles cannot read or write the table and nobody can change or delete a row.
- **AS-R3-AC3**: The admitter of a manifest gets `PROFILE.CAPABILITY.NOT_GRANTED` on every transition of it; another rostered operator passes.
- **AS-R3-AC4**: A live school nomination holds the research capability; no source, a failing source and a non-`true` answer do not.
- **AS-R3-AC5**: Each capability of FR-059 is refused to a rostered or named person when no drafter is given.

### Owner view, operator step-up, drafter records and roster rules (FR-060 to FR-068)

These clauses narrow FR-089, FR-091, FR-044, FR-049, FR-050, FR-051, FR-053, FR-056 and FR-059 and are applied with them.

- **FR-060 (owner view of lifecycle records)**: The lifecycle timeline and every deletion-plan response given to the tenant owner (create, read, execute) MUST carry no actor identity other than the reader's own, no free-text reason of an event the reader did not perform, and no legal-hold reference. A platform operator's view carries all three. The view is chosen by the reading path, never by a role label or a request value: every owner-facing route applies the owner view to the record the service answers. Stored rows are not changed: a plan still records the hold reference.
- **FR-061 (platform step-up on operator writes)**: `profile.claims.check`, `profile.budget.record`, `profile.locale.submit`, `profile.locale.admit`, `ops.signal_inventory.draft`, `ops.signal_inventory.approve`, `release.manifest.draft`, `release.manifest.admit` and `release.manifest.transition` MUST, after the grant, require a fresh `PLATFORM_TENANT_LIFECYCLE` elevation of the acting session. That purpose is honoured only for a principal that also holds a live platform-operator grant (INV-AUTHZ-044). Without it the operation is refused with `LIFECYCLE.STEP_UP.REQUIRED` and has no effect. Reads are unchanged.
- **FR-062 (drafter records)**: Three operations store who drafted exactly what, in an append-only control-plane record: locale evidence (`profile.locale.submit`), a signal inventory draft (`ops.signal_inventory.draft`) and a manifest draft (`release.manifest.draft`). The record binds a digest of the exact content the approval takes: the approval request without its intent id (with its locale, for a locale), or the signed manifest bytes. Each of these three capabilities is rostered on its own; it confers no approval and an approval capability confers no submission. Storing a draft admits nothing. The signal inventory draft route is mounted under FR-093.
- **FR-063 (approval takes the stored drafter)**: Locale admission, inventory approval and manifest admission MUST pass the stored drafter of the exact content to the source. They are refused to every person who stored a draft of that content, and refused when no draft of it is stored or the record cannot be read. No request field names a drafter. A manifest transition is refused to the admitter (FR-051) and to every person who stored a draft of that manifest (FR-044).
- **FR-064 (research ethics drafter)**: Research ethics approval MUST be refused to the project's researcher (the account of the enrolled student, `students.profile_id`) and to a protocol submitter (`research_proposal_versions.actor_id` of a `submitted` transition, read as `staff.user_id`), whatever grant row or nomination they hold. A project that stores neither is refused with `RESEARCH.AUTHORITY.MISSING` and reason `DRAFTER_UNKNOWN`. Revocation is not an approval (FR-059 names approval only): it only narrows what may be collected (feature 77 FR-007), so whoever holds `research.ethics.approve`, by grant row or nomination, MUST be able to revoke, with or without a stored drafter.
- **FR-065 (roster target)**: The signed roster body MUST carry `target`, a deployment target. It verifies only when the installed boot policy names exactly one deployment target and the two are equal; a roster for another target, or with none, is unverified and does not raise the mark.
- **FR-066 (malformed nomination)**: A nomination whose `namedBy` is missing, empty or not a string MUST be refused.
- **FR-067 (what a write path may record)**: A roster is recorded only for a caller it names in some entry, current or not, and only when its `sequence` is at most 1000 above the recorded mark (above 0 when none is recorded). A higher sequence is refused and not recorded, so no single roster can exhaust the order and a later roster always supersedes. A caller the roster does not name is refused without touching the mark.
- **FR-068 (nomination read)**: The school-nomination port MUST receive the tenant id and the school id of the question, so its binder predicates both.
- **FR-069 (no self-appointment)**: An examiner appointment and a research supervisor assignment MUST be refused when the appointee is the acting person: the staff row of the acting account, or the account id itself. Ids are compared without regard to letter case, as the store compares them, and so is the examiner's comparison with the project supervisor. The refusal is the operation's not-eligible code, writes no appointment and is audited.

- **AS-R4-AC1**: The owner's timeline and plan responses carry no other actor id, no other person's reason and no hold reference; the operator view carries all three; the stored plan item keeps the reference.
- **AS-R4-AC2**: Each operation of FR-061 is admitted with the elevation and refused without it; a principal without the operator grant is refused; the reads need none.
- **AS-R4-AC3**: On the replayed migration chain, each draft is stored; its drafter is refused; another rostered operator is admitted; content with no draft is refused; rows cannot be changed or deleted and client roles hold no right.
- **AS-R4-AC4**: The researcher and a protocol submitter are refused; another holder is admitted; a project with neither is refused.
- **AS-R4-AC5**: A badly signed roster of a higher order is refused and the earlier roster is still admitted; `tenant.cancel` is not held through a request that names no tenant of its own.
- **AS-R4-AC6**: A roster for another target or with none is refused without raising the mark; a malformed `namedBy` is refused.
- **AS-R4-AC7**: A sequence 1000 above the mark is recorded and 1001 above is not; after the largest integer is offered, the next roster is still admitted; a stranger moves no mark; the nomination port receives the tenant id; a named ethics officer revokes a project that stores no drafter.
- **AS-R4-AC8**: A granted holder who names their own staff row or account id, in any letter case, as examiner or supervisor is refused with no appointment and one denial record; the supervisor written in capitals is still refused as examiner; another person is admitted.

### School nomination binding (FR-070)

Added 2026-12-23: the port of FR-089 was built with a default that answers nothing, so no school-named capability could be held outside a test that injected a source.

- **FR-070 (nomination record)**: The school-nomination port MUST be bound, in the module that owns the source, to the stored school approver nominations (FR-020 to FR-039). A school-named capability is read under the holder family of the table below and under no other family. It is held only while the approval check of FR-022, FR-026 and FR-037 answers for that school, family and person. The tenant of the question comes from the authenticated request, and the research routes refuse an impersonated session before the source is asked (feature 77 FR-022). The namer's school is the nomination's school, because only a current administrator of that exact school can write one (FR-020). A school-named capability with no row answers nothing.

| Capability | Holder family | The act it is for |
| --- | --- | --- |
| `research.ethics.approve` | `university.research_ethics_approval` | Feature 77 FR-007: research MUST NOT proceed beyond "the exact approved ethics/safety scope" |
| `research.supervisor.assign` | `university.research_supervisor_assignment` | Feature 77 FR-003: "supervisor assignment MUST be conflict-checked and effective-dated" |
| `research.examiner.appoint` | `university.research_examiner_appointment` | Feature 77 FR-012: "Examiner appointment MUST be a separate current, conflict-checked, purpose-scoped operation" |
| `research.result.issue` | `university.research_result_issue` | Feature 77 FR-016: only the current authorized board "MAY issue an immutable research result" |
| `research.grant.issue` | `university.research_data_grant_issue` | Feature 77 FR-024: a research data purpose grant "MUST be issued only by" a holder of the capability |

A family that names who publishes a research policy (`university.research_ethics`, `university.research_examination`, `university.research_awards`, `university.research_progress`, `university.research_submission`) or who appoints or issues authority (`university.research_panels`, `university.research_capabilities`) confers no act of the table: feature 77 FR-001 keeps those authorities separate. No holder family confers another row's act.

- **AS-R5-AC1**: Through the university module's own providers, a member of school A named there by its administrator for a capability's holder family holds that capability in school A.
- **AS-R5-AC2**: A member not named, one named for the matching publisher family or for another holder family, one named at a sibling school only, one whose nomination was withdrawn and one who left the school are refused with `RESEARCH.AUTHORITY.MISSING`, and nothing is written.
- **AS-R5-AC3**: The port answers nothing for another tenant, another school, another capability or another person, and a transaction handed to it is locked and read.

### School context of a capability route (FR-071)

Added 2026-12-23: a route with no role list passed the role guard before the school rows were published, so every caller of these research routes was refused.

- **FR-071 (school rows of a capability route)**: A research route under no role list MUST take its school scope from the caller's live `user_roles` rows in the request authorization snapshot, under the liveness rule of the role guard. The rows only narrow the schools a request acts in; authority stays the capability (FR-058) or the route's own relationship check. No role list is added. A caller with no live row is refused.
- **AS-R6-AC1**: Over HTTP through the university module, a named holder is admitted on each capability route of their own school.
- **AS-R6-AC2**: The same holder is refused on another school's project and another tenant's; a member with no capability is refused; a caller whose role row has ended and a disabled account are refused.
- **AS-R6-AC3**: Every research handler that skips the role list carries the school-row guard.

### Tenant owner record (FR-074, FR-075)

These clauses define the record FR-090 reads.

- **FR-074 (the owner record)**: The owner of a tenant MUST be read from a stored record of tenant, owner person, source, recorded instant and end instant. A tenant holds at most one live record. Row security is on, client roles hold no right, and the backend role may only read and add: no row is changed or removed, so nothing writes the end instant until an ownership transfer is specified. The read predicates the tenant. No record, an ended record and an unreadable record refuse every TENANT_OWNER capability. No role label, administrator standing or existing data creates a record, and nothing backfills one.
- **FR-075 (who writes it)**: Exactly two writes create a record. School and group sign-up write it for the founder, in the transaction that creates the tenant. Operator provisioning names the owner through the bootstrap invitation: accepting a school-administrator invitation whose contact digest matches the committed provisioning intent's stored bootstrap-owner hash writes it in the acceptance transaction, and counts as at sign-up. That write happens only while the tenant has no record at all. Platform tenant creation and an owner-network child name no owner, so they have no record. Sign-up MUST also leave the founder a `public.users` row in the new tenant: every write that names the founder as its actor references it.
- **FR-075a (the recorded owner needs no role label on the owner routes, PROVISIONAL, CTO ruling 2026-12-23, ledger BM-074; owner confirms before main)**: Accepting the bootstrap invitation gives the owner a `school_administrator` grant and no role label, so the routes below MUST admit the live recorded owner (FR-074) of the session's own tenant without one. The owner path refuses an impersonated session and an ended record. Its school scope is derived from the record: the owner's tenant, with every school id in the path or body looked up under that tenant before anything is read or written, so another tenant's school answers like one that does not exist. The capability check and its `TENANT_LIFECYCLE` step-up are unchanged. Every other caller meets the route's role gate as before.

| Route | Holder the spec names | Role gate for others |
| --- | --- | --- |
| `POST /organization/schools` | group owner (feature 36 API table; authority table above) | unchanged |
| `POST /organization/schools/:id/name-versions` | leaf scope (feature 36 School scope); TENANT_OWNER (above) | unchanged |
| `POST /organization/schools/:id/archive` | leaf scope with `school.archive` (feature 36 API table); TENANT_OWNER (above) | unchanged |
| `GET /organization/school-topology` | the holder of `school.move` or `staff.school.transfer`: TENANT_OWNER (above) | unchanged |
| `POST /organization/schools/:id/move` | source and destination owner (feature 36 API table) | unchanged |
| `POST /organization/staff-transfers` | source and destination authority (feature 36 API table); TENANT_OWNER (above) | unchanged |
| `/platform/tenants/:id/slug-claims` and `/domain-claims` | tenant owner (feature 36 API table) | unchanged |

- **AS-R8-AC1**: A person with a `school_administrator` grant, the owner record, no role label and a fresh step-up is admitted on each route above.
- **AS-R8-AC2**: An administrator who is not the owner, an owner of another tenant, an ended record and an impersonated session are refused, and another tenant's school id answers like an unknown one.

- **FR-073 (staff admitted on a staff role grant, PROVISIONAL, CTO ruling 2026-12-23, ledger BM-080; owner confirms before main)**: Accepting a staff invitation gives a role grant and no role label. On a route that declares it, and only where the role gate would refuse, the backend MUST admit a live staff role grant holder of the school the request acts in (FR-072), and set the school scope to that school from the grant. No role name is set. The route's own capability check decides the act. It is declared route by route, only where a capability check follows and the route's queries have been read; never on a route with no such check. An impersonated session is never admitted this way (BM-100).
- **AS-R9-AC1**: On each declared route a staff member holding only grants, with the named capability, is admitted; without it they are refused by the capability check.
- **AS-R9-AC2**: A person who is not staff of that school, an ended staff grant, another tenant and an impersonated session are refused; a caller whose label authorises the route is decided as before, and an undeclared route is unchanged.

- **AS-R7-AC1**: On the replayed migration chain, school sign-up with and without an institution level, and group sign-up, each leave exactly one live record naming the founder, written by the transaction that created the tenant, and a `public.users` row for the founder in that tenant.
- **AS-R7-AC2**: Accepting the bootstrap-owner invitation writes the record, also after that invitation is withdrawn and another is issued to the same contact; an invitation to any other contact writes none; a tenant that already has a record keeps it.
- **AS-R7-AC3**: A tenant created by platform tenant creation has no record and its owner routes refuse; the owner of one tenant is refused on another; an administrator or owner role label without the record is refused.
- **AS-R7-AC4**: For each of `school.rename`, `school.create`, `school.archive`, `school.move`, `staff.school.transfer`, `tenant.cancel`, `tenant.lifecycle.read`, `tenant.slug.claim` and `tenant.domain.claim`, the founder recorded by sign-up is admitted after the step-up and the route stores or answers the real outcome.
- **AS-R7-AC5**: The table refuses a second live record and any change or removal by the backend role, and grants client roles nothing.

### Installed operator roster (FR-092)

PROVISIONAL (order O97, 2026-12-30). FR-091 reads the roster through a port whose default answers nothing, so a signed roster admitted nobody.

- **FR-092 (roster installation)**: The roster port MUST be bound to the file named by `BRIGHTPATH_PLATFORM_OPERATOR_ROSTER_FILE`. The value MUST be an absolute path to a regular file of at most 262144 bytes, read on every question with nothing cached. The trust anchors MUST come only from the installed `RELEASE_AUTHORITY_BOOT` source, verified as the release control context verifies it; no anchor or key is taken from the environment or from the file. No variable, a relative path, a missing, unreadable, non-regular, empty or oversized file, and a boot source that is absent, uninstalled or unverified each answer no roster, so the question is refused. No digest of the file is pinned: its signature (FR-091) and the durable order mark (FR-053, FR-056) protect it.

- **AS-R8-AC1**: Each refusal of FR-092 answers no roster; a readable file with a verified boot source answers the file's exact bytes and the installed policy.
- **AS-R8-AC2**: On a real route a roster signed by an anchored key admits a live tenantless operator it names; a live operator it does not name is refused with the consumer's code.

### Signal inventory draft route (FR-093)

PROVISIONAL (order O97, 2026-12-30; ledger BM-242). It replaces the sentence of FR-062 that left the route unmounted.

- **FR-093 (mounted draft route)**: `POST ops/signal-inventory-drafts` MUST be mounted, take the request of the inventory approval, require `ops.signal_inventory.draft` and the FR-061 step-up, and store the drafter record of FR-062. Its catalogue row is deny-only and cites its own pending requirement, on no release list, so a release-restricted runtime answers the disabled-operation refusal and stores nothing.

- **AS-R9-AC1**: In a release-restricted runtime the route is refused and nothing is stored.
- **AS-R9-AC2**: A rostered drafter stores a draft; another rostered operator approves exactly that content; the drafter's own approval and an unrostered operator are refused.

### Stored operator grant on every rostered decision (FR-094)

PROVISIONAL (builder order, 2026-12-31). A rostered operator whose stored grant was revoked, ended or not yet valid could still read the claims of any tenant, the cohorts and the manifests, because only the write step-up read the grant.

- **FR-094 (roster and stored grant)**: A PLATFORM_OPERATOR capability passes only when, besides FR-091, the person holds a live stored PLATFORM `platform_operator` grant at the moment of the request (status, window, revocation and profile liveness as the grant reader answers them). It applies to every read and every write, is checked on the server per request and nothing is cached; a support or impersonated session stays refused. Not covered: `ops.signal.read`, which the first-school list admits by the stored grant alone and which therefore does not yet ask for a roster entry.

- **AS-R10-AC1**: On the real routes a rostered operator whose stored grant is revoked, ended, not yet valid or absent is refused with 403 on the tenant claims, cohort and manifest reads and on a write; with a live grant each is admitted; the same operator in an impersonated session is refused.
- **AS-R10-AC2**: The capability projection answers an operator screen only to a person its route would admit: a roster entry for that capability and a live stored grant. A write screen counts a newer roster a write would record; nothing is recorded by the read. A live grant alone is answered none.

## Success Criteria

- **SC-001**: For each of 6 grant-issue adverse cases and the valid case, 0 active grants appear for any refused case and exactly 1 for the valid case.
- **SC-002**: For each of 7 business paths (request, replay, event, export, file, job, provider effect) a revoked actor produces 0 new effects and a valid scoped counterpart succeeds.
- **SC-003**: Removing any one of the relationship, purpose, time, MFA or duty conditions from a protected operation yields denial in 100 percent of runs, and 0 operations fall back to role rank or tenant-only access.
- **SC-004**: Deleting each live capability/elevation/scope check flips its separately constructed fixture result (mutation proof), for every check in the enabled operation set.
- **SC-005**: After revocation or exit, direct URL, deep link, server read and offline replay each deny in 100 percent of runs while payslip access and payroll recovery authority remain where authorized.
- **SC-006**: A composed custom role never loses an explicit denial, and the composer exposes 0 non-delegable operations.
- **SC-007**: All 18 acceptance entries bound to this feature (one Gherkin scenario per distinct AC id) have an executable anchor in each of the four implementation tasks D2-D5 and a `SPEC-CASE requirement-trace` row in D1; `features/anchors/BPA-PRINCIPAL-CAPABILITIES.json` and `check_specs.py` agree row for row.
- **SC-008**: No claim of enablement, availability or release-readiness is made by this feature; its Release Status section is the only statement of profile standing, and it is derived from `FIRST_SCHOOL_PORTAL_V1` and the owner decisions of 2026-10-07.

---

## Data Ownership & Isolation

Authority is a server-derived, tenant-and-school-scoped fact; no client claim, label or rank creates it.

| Rule | Requirement |
|---|---|
| **Grant record** | A grant binds a principal, a catalogued operation (or capability set), a resource scope (tenant, ADR-006 leaf school, resource), purpose, effective-from/to, MFA/step-up condition and provenance (grantor, intent). |
| **Predicates** | Every authorization read and write carries tenant plus applicable school and resource predicates explicitly (backend Prisma bypasses RLS). A tenant-only check is never sufficient for a school-scoped operation. |
| **Delegation ceiling** | The grantor's delegable set is computed on the server from the grantor's own current effective grants; a grantor can never issue a grant wider than their own, outside their school or a duty combination the profile forbids. A tenant-wide grant needs tenant-wide authority. |
| **Role catalogue (V1)** | Exactly platform operator, school administrator, teacher, finance preparer, finance approver (+ exam officer only if LB-07 says so). The operator holds no school-content capability and is never issued inside a school; administrators invite teacher/finance/exam-officer roles; only the operator invites administrators. |
| **Group root** | A group-root grant does not imply leaf operation grants; every leaf needs its own. |
| **Cross-path** | Request, replay, event, export, file, job and provider-effect paths re-check at their own boundary; stored tokens, caches and payloads never supply past authority. |
| **Denials** | Logged without protected identifiers or payloads. |
| **Fail closed** | Missing metadata, unclassified global query or unknown operation denies. |

---

## Key Entities

- **Principal**: canonical authorization subject linked to a verified provider subject; never merged by name, email or phone.
- **Catalogued operation / capability**: backend-defined vocabulary published through OpenAPI; the only unit of authority.
- **Grant**: principal x operation(s) x resource scope x purpose x effective window x conditions x provenance; versions retained.
- **Delegation ceiling**: derived set of grants the grantor may issue.
- **Narrowing / revocation transition**: versioned, effective-dated change to a grant.
- **Duty-conflict rule**: forbidden combinations of grants (separation of duties).
- **Authorization metadata**: per-operation declaration of required capability, relationship, purpose, time, MFA and duty conditions.
- **Notification delivery**: separate fact describing messages about a grant; never evidence of acceptance.
- **Custom role (composition)**: named set of grants whose restrictive conditions are preserved.

---

## API Requirements

Paths below are relative to the global `/api/v1` prefix set in `backend/src/app-setup.ts` (the portal reaches them through the same-origin `/api` BFF of ADR-005).

Target operation classes (paths proposed; current neighbours shown; `catalogue_operation_id` by LB-09). DTOs validated (class-validator), unknown fields rejected, mutations carry a body `intent_id` plus the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`; Postgres `idempotency_keys`, 24 h dedup horizon; the unique `(tenant_id, intent_id)` index on `access_grants` is the backstop after that horizon, and the same intent with a different semantic digest returns `409`), lists paginate at most 100 per page (default 25, keyset cursor). Rate limits: every route inherits the `AppThrottlerGuard` per-user defaults in `backend/src/app.module.ts` (5 per 1 s, 30 per 10 s, 120 per 60 s; provisional until LB-34); grant issue, narrow and revoke are additionally limited to 20 per 60 s per grantor and 200 per 24 h per tenant, permission check to 60 per 60 s per principal; `429` carries `Retry-After` and creates no effect.

| Operation | Current neighbour / proposed path | Authorization predicate | Result and errors |
|---|---|---|---|
| Issue grant | `POST /auth/roles/contexts` -> proposed `POST /access/grants` | grantor ceiling derived on server; tenant + school | 201 grant with provenance; 403 ceiling/self-escalation/foreign school; 409 duplicate/conflicting duty/stale grantor (typed) |
| Narrow grant | proposed `POST /access/grants/:id/narrowings` | grantor ceiling; effective boundary | 200 new version; history kept |
| Revoke grant | `DELETE /auth/roles/contexts/:id` -> proposed `POST /access/grants/:id/revocations` | actor must be able to grant that scope; ceiling in target row's school | 200; unrelated grants untouched; non-disclosing 404 outside scope |
| List grants / effective access | `GET /auth/roles/contexts`, `GET /auth/roles/:userId/effective` | read capability + scope | paginated; no cross-tenant rows |
| Permission check | `POST /auth/roles/permissions/check` | caller's own context | allow/deny with reason code, no rank |
| Compose custom role (post-V1) | proposed `POST /access/custom-roles` | delegable ops only | denial-preserving composition; 422 non-delegable op |
| Exit / effective boundary job | scheduled fence of grants and sessions | system actor, re-validated | durable, interruption-safe, per-work-item report |
| Authorization metadata registry | build-time generated from controller decorators | n/a | CI fails if an operation lacks metadata |

Grant issuance and revocation are effectful: declared `ZERO_OR_ONE`, idempotent by `intent_id`, atomic with the audit fact (`BP-AUDIT-ATOMICITY-001`). Errors use the single envelope (feature 25); authorization lookups are non-disclosing.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

**Portal (MUI v7)** under settings/people: *Access* list per person with exact operations, scope (school), effective dates and provenance; *Grant* dialog that lists only delegable operations for the actor (anything else is absent, not disabled), shows the resulting scope in plain words and requires a purpose-bound step-up (current password plus a fresh TOTP challenge, valid 15 minutes and bound to that one purpose; LB-06-F08, amending OWNER-IDENTITY-001) for grant issue, widen and revoke (including revoke-all for another principal); *Narrow* and *Revoke* dialogs with an effective time and a preview of what stops working; *Exit* checklist (staff exit) showing each work item (grants, sessions, assets, handover, retention, payroll recovery) with separate status; *Custom role composer* (post-V1) showing denials as first-class rows. States: loading skeleton, empty ("No access granted"), error with correlation id, denied (no capability - the page is absent from navigation and the server also denies the URL), offline ("access changes need a connection").

**Principal (school head) pages** (Approvals, Broadcast, Grade release, Reports): visible actions come from the capabilities returned by the server, never from the label "principal"; a revoked entitlement removes the action and the direct URL also denies.

**Native:** no grant management; native shows only what the server permits, and a revoked relationship locks and purges per feature 26.

Accessibility: WCAG 2.2 AA; keyboard-complete dialogs and tables; effective-date pickers operable by keyboard and screen reader; status not colour-only.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Tenant-scoped, RLS enabled, migrations only under `supabase/migrations/` (reversible, expand/contract).

- Today: `user_roles(id, user_id, tenant_id, organization_id, role varchar(100), department, title, created_at, updated_at)` unique on (user, tenant, organization, role) - a label table with no effective window, operation list, purpose or provenance.
- Target `access_grants(id, tenant_id, scope_kind: SCHOOL|TENANT, organization_id (non-null leaf when scope_kind = SCHOOL; null only when scope_kind = TENANT with an explicit tenant-wide capability, per ADR-006 point 5 - a null alone is never a wildcard), principal_id, operation_set_ref, resource_scope jsonb(schema-validated), purpose, effective_from, effective_to, mfa_condition, status, version, parent_grant_id, granted_by, intent_id, created_at)`; unique (`intent_id`, `tenant_id`); exclusion constraint preventing overlapping duplicate identical grants.
- `access_grant_events(tenant_id, organization_id, grant_id, kind: issued|narrowed|revoked|reinstated, effective_at, actor, intent_id, reason)` append-only; written in the same transaction as the grant change (atomic audit).
- `access_duty_conflicts(operation_a, operation_b, scope)` control-plane catalogue (closed class, no tenant_id by design, server-derived scope, independently reviewed per INV-AUTHZ-028).
- `access_grant_deliveries(tenant_id, grant_id, channel, state, attempted_at)` separate from grant state; RLS on every table above except the closed control-plane catalogue.
- Authorization metadata is generated from controller decorators and checked in CI; no table.
- Backfill: existing `user_roles` rows map to the five-role catalogue grants by a reviewed, hash-verified migration; role labels remain display-only.

---

## Security, Privacy & Offline

**Threats.** Privilege escalation (self-grant, ceiling forgery, sibling-school grant); wildcard/rank bypass; stale-token or cached-authorization use after revocation; confused deputy via jobs/events/exports; missing annotation leading to open endpoints; duplicate or conflicting grants from races; notification mistaken for acceptance; lock-out of the incumbent by an over-reaching revoker; group-root over-reach.

**Controls.** Server-derived ceilings and scopes; deny-by-default metadata; per-path re-checks; effective-dated versioned grants; compare-and-set on grant versions; idempotency and `ZERO_OR_ONE`; duty-conflict catalogue; atomic audit with the transition; a purpose-bound step-up (current password plus a fresh TOTP challenge, valid 15 minutes and bound to that one purpose; LB-06-F08, amending OWNER-IDENTITY-001) for every grant issue, widen or revoke; MFA condition in metadata; next-boundary revocation independent of token expiry; independent adverse fixtures plus mutation proofs.

**PII classes.** Principal identifiers and role assignments (internal); no learner data.

**Audit events (atomic).** Grant issued/narrowed/revoked/reinstated, denied escalation attempt (count + redacted), exit fence executed per work item, notification delivery result.

**Offline-capable portion.** None for grant management (online-only, authoritative). For any later offline journey, queued intents re-authorize at replay and a revoked or narrowed grant denies replay and moves work to visible attention; no authority is ever cached for offline use beyond the server-issued, short-lived, profile-bounded lease defined in feature 26. Recovery point: server-held grants and events.

---

## Non-Functional Requirements

**Performance (profile evidence, not defaults).** Authorization decisions are in-process lookups over a cached, generation-stamped grant set. To keep the next-protected-boundary guarantee on serverless instances, every protected request compares the cached generation with the tenant's current grant generation (one indexed single-row read, or a value carried by the per-request session lookup) and reloads on mismatch; a time-based staleness window alone is NOT sufficient, because it would let instance B allow a revoked grant until the window ends. Revocation on instance A is therefore denied on B at B's next protected boundary; per-request authorization overhead is measured and recorded (no number asserted here); grant list endpoints paginate at most 100.

**Scale.** V1 limits: up to 150 staff and a handful of grants each; design for tens of thousands of grants per tenant via indexes on (tenant, principal, effective window).

**Availability / RPO / RTO.** If the grant store is unreadable the system fails closed (deny); no stale-allow. Server RPO per LB-32. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent.

**Localisation.** English-only UI in V1; operation names and scope descriptions are keys with plain-language text; dates in the school timezone; RTL-ready layout.

**Accessibility.** WCAG 2.2 AA.

**Data retention.** Grant events are audit facts retained per the audit schedule; they survive principal deletion by pseudonymised reference where rights handling requires.

---

## Observability & Operations

- **Logs:** structured, redacted; denials record operation class, reason code and correlation id, never protected identifiers or payloads.
- **Metrics:** `authz_denied_total{reason,path}`, `grant_issue_refused_total{reason}`, `grant_cache_generation_lag_seconds`, `revocation_propagation_seconds` (instance A -> B), `operation_missing_metadata_total` (CI-zero), `exit_fence_work_item_total{state}`.
- **Alerts:** an operation reachable without metadata (page); any protected request allowed with a stale generation (`authz_stale_generation_allow_total` > 0, page, must be impossible by construction); revocation propagation above the profile threshold (OPEN; recommended default p99 <= 5 s between commit and the first denying boundary on another instance); one actor accruing >= 5 escalation refusals within 15 minutes (ticket); exit fence work item stuck; grant store read failures.
- **Audit:** as in Security.
- **Runbooks:** "revoke all access for a compromised account", "grant ceiling dispute", "exit fence interrupted", "stale authorization cache".
- **Support tooling:** read-only effective-access explainer (why allowed/denied) for school administrators; operator sees counts only, no school content.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Idempotency / reconciliation | Recovery |
|---|---|---|---|---|
| Grant store unreachable | read error | Operations deny (fail closed); clear unavailable message | none | Restore; no stale allow |
| Lost response after issue | timeout | "Checking whether the grant was created" | Same `intent_id` returns the one grant or typed conflict | Status read |
| Concurrent identical grants | exclusion/CAS | One grant, one typed conflict | Provenance-bearing single record | none |
| Stale grantor | grantor version compare | Refused with explanation | none | Re-authenticate / re-grant |
| Notification provider fails | delivery state | Grant shows active; delivery failed | Separate fact; resend is a new delivery op | Resend |
| Revocation on A, cached authorization on B | cross-instance generation | B denies at next protected boundary | Event + DB generation | Automatic |
| Exit fence interrupted | per-work-item state | Items shown separately; retry | Idempotent per item | Resume |
| Queued job fires after revocation | handler re-check | Job denied, moved to attention | No effect created | A new grant only if an authorized grantor issues one within their ceiling |
| Revoker over-reaches | ceiling check | Refused (cannot revoke more privileged) | none | Escalate to owner/operator |
| Audit write fails | atomic failure | Grant change rolled back, typed unavailable | Reversible: rollback | Restore audit path |

---

## Rollout, Migration & Feature Flags

- **Gating:** issue and revoke are list-A operations in FIRST_SCHOOL_PORTAL_V1 behind the ADR-007 envelope and the owner receipt; narrow and custom role composition stay disabled (list B / post-V1). Kill-switch: per-operation flag; revoke is never disabled (it is the containment path).
- **Migration order (expand/contract):** (1) add `access_grants` and events beside `user_roles`; (2) dual-write from the existing role-context endpoints; (3) switch guards to read grants in report-only (compare with label decisions, log differences); (4) enforce grants; (5) make labels display-only; (6) contract after one release. Reversible at each step.
- **Data import:** reviewed backfill of existing `user_roles` into the five-role catalogue grants; any row that cannot map is surfaced to the school administrator, not guessed.
- **Rollback:** return to report-only; never delete grant events.
- **Release order:** D2 policy-input boundary -> D3 primitives -> D4 journeys -> D5 acceptance.

---

## Dependencies, Risks & Open Questions

**Upstream:** BPA-TENANT-ISOLATION, BPA-TENANCY-LIFECYCLE (`BP-REVOCATION-001`), BPA-IDENTITY-RELATIONSHIPS, ADR-007 catalogue; owner decision OWNER-GRANT-001. **Downstream:** every operation in the catalogue depends on this model; payroll (feature 29), recruitment (feature 32) and record boundaries (feature 31) consume it.

| Risk | Mitigation |
|---|---|
| Label/rank logic persists in code paths (platform_admin in content allow-lists) | Report-only diff, then enforce; semgrep rule; LB-21 proof that the operator is denied content operations |
| Revocation not propagated across Vercel instances | Generation counter checked at protected boundaries; cross-instance test |
| Fixture-only tests give false confidence | Independent adverse fixtures with mutation proof per check |
| Backfill maps a user to too much access | Reviewed mapping; unmapped rows surfaced; least-privilege default |
| Solo school has one administrator | Owner decision with compensating controls; never silently waived |

| Open question | Owner | Due | Recommended default |
|---|---|---|---|
| (1) Is `BP-GRANT-NARROW-001` enabled in V1? | Owner (OWNER-GRANT-001) | PROFILE-R1, 2026-11-06 | No: revoke and reissue |
| (2) Is an exam-officer role needed (LB-07)? | Owner / school | PROFILE-R1, 2026-11-06 | Only if LB-07 records a moderation stage |
| (3) Exact duty-conflict catalogue for finance (LB-07-FINANCE) | Owner with finance lead | before D3 enforces duty conflicts | preparer and approver on the same ledger forbidden; nothing else forbidden until named |
| (4) Final shape of effective access explanations | Product/UX lane | before D4 | operation, scope, effective window and the grant id that allows it; never a rank |
| (5) OPEN: revocation propagation budget and per-request authorization overhead budget | Release-profile approver (LB-24/UX-BUDGET) | PROFILE-R1, 2026-11-06 | propagation p99 <= 5 s; authorization overhead p95 <= 10 ms per request on the deployed backend, measured and frozen |

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-33** (DECIDED-PENDING-EVIDENCE). Performance and capacity budgets introduced by specs: circulation desk (23), revocation propagation and authorization overhead (30), revocation bound (21), timetable slot bounds (89), lease/heartbeat per queue (95), lease and change-log retention (57), export row/byte limits (52), file-proxy exposure (26), audit detection SLO and checkpoint cadence (78), replay window (56). **Decided value:** Adopt each spec's stated value as a provisional planning target, never a claim: loan/return/reserve p95 <= 400 ms and catalogue page p95 <= 600 ms and <= 50 KB gzip (23); revocation propagation p99 <= 5 s and authorization overhead p95 <= 10 ms (21, 30); 2,000 slots per timetable version and 500 per request (89); file proxy 1 MiB or 30 s per boundary (26); audit checkpoint every 1,000 facts or 5 minutes, verifier every 15 minutes, detect and page within 30 minutes (78); lease durations declared per operation and measured (95, 57). Journey latency thresholds are then frozen at 1.5 x measured staging p95 (OWNER-OPS-001-JOURNEYS). Evidence that changes it: LB-24/LB-33 staging measurements recorded with the device specification.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **CAPABILITY-NAMES** (DECIDED). Capability, event and metric names (13 department.read/manage, convention 20, 20 ICT capabilities, 26 native session paths, 57 catalogue ids per journey). **Decided value:** Names in specs are working labels. The target shape domain.resource.action is assigned together with catalogue_operation_id by LB-09 at the 2026-10-24 row freeze for list A, and at admission for anything later; metrics are snake_case with unit suffix and no tenant, learner or free-text label values. No name creates authority. The ICT capability set fits the OWNER-GRANT-001 grant model unchanged as catalogued per-operation capabilities (feature 20 stays disabled in release 1).
- **O-30-1** (DECIDED). Is BP-GRANT-NARROW-001 enabled in V1? **Decided value:** No: narrowing is revoke and reissue.
- **O-30-2** (DECIDED). Is an exam-officer role needed, and the finance duty-conflict catalogue (30 Q2, Q3)? **Decided value:** Exam officer only if LB-07 records a moderation or approval stage. Finance duty conflicts: preparer and approver of the same financial transition must be different principals, enforced at the transition; nothing else is forbidden until the school names it.
- **O-30-4** (DECIDED). Final shape of effective-access explanations. **Decided value:** Each explanation lists operation, scope, effective window and the grant id that allows it; never a rank or role label as the reason.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

| Layer | What is proved | Anchor home |
|---|---|---|
| Unit (policy helper) | Ceiling derivation, duty conflicts, metadata completeness, label/rank inertness | D2 `graph-principal-capabilities-policy-helper.spec.ts` |
| Integration (real PostgreSQL) | Grant issue/narrow/revoke transitions with CAS and atomic audit; per-path re-check; cross-instance revocation | D3 `backend/src/auth/*.spec.ts` (declared set: roles, guards, role-mutation-policy, revoke-role-ceiling, session-tracking, tenant-active, supabase.guard) |
| Contract | Metadata registry vs controllers; generated clients expose capabilities, no role hierarchy | D3 shared suite |
| Journey (server) | Issue -> narrow -> revoke -> exit fence across direct, delayed and offline paths | D4 `roles.controller.spec.ts`, `roles.guard.spec.ts`, `principal-hod-assignment.helper.spec.ts`, `auth-session.controller.spec.ts` |
| Page (Vitest) | Access list, delegable-only grant dialog, revoked action absent, composition scope | D4 `apps/portal/src/tests/pages/principal/*.test.tsx` (new) |
| Acceptance | All 18 entries end to end | D5 `graph-principal-capabilities-acceptance.spec.ts` |
| Security | Two tenants x two sibling schools; separately constructed authorized/forbidden/stale-grantor/revoked actors; IDOR | D3-D5 |
| Mutation | Delete each live check; the matching fixture flips | all |

**Gates:** canonical backend verification `run` then `check`; `bash scripts/ci-local-gates.sh` (tsc); coverage 99/99/99/81; `openapi-freshness`; semgrep ratchet (no role-label authorization in new code, no unmetadata'd controller); god-file caps (services 200, controllers 150); spec-clause gates.

---

## DevSecOps & Supply Chain

**STRIDE.** Spoofing: forged grantor or principal (server-derived identity). Tampering: client-selected ceiling or scope (ignored). Repudiation: atomic grant events with actor and intent. Information disclosure: effective-access listing across tenants (scoped, non-disclosing). Denial of service: grant spam (rate limits, uniqueness). Elevation: self-escalation, sibling-school grant, label/rank fallback, missing metadata (denied by construction).

**OWASP mapping.** API1 BOLA, API3 property-level, API5 broken function-level authorization (the central risk here), API6 sensitive business flows (grant issuance), ASVS V4 (access control) entire chapter, V2 (step-up), V7 logging.

**Tooling.** Semgrep rules (add to `.claude/semgrep/brightpath-invariants.yml`): authorization decided by `role ===`/rank comparisons in new code; controller method without authorization decorator; direct `user_roles` writes outside the grant service; ratchet may not grow (the current baseline is read from `.semgrep-baseline`). Secrets: none new. Dependencies: none new. SBOM unchanged. Service role: the grant service is the only writer of grant tables; reads for decisions use the narrowest path.

---

## Code Quality & Consistency

Layering: controller (decorated, DTO-validated, Swagger) -> `access-grants.service` -> helpers (`grant-ceiling.helper`, `grant-transition.helper`, `duty-conflict.helper`, `authorization-metadata.registry`); services at most 200 lines, controllers 150. Reuse and migrate, do not fork: `auth/roles.guard.ts`, `roles-contexts.controller.ts`, `role-mutation-policy.ts`, `role-grant-scope.helper.ts`, `role-context-scope.helper.ts`, `revoke-role-ceiling.ts`, `permission-check.policy.ts`, `principal-transfer-role.helper.ts`, `session-tracking.helper.ts`, `tenant-active.guard.ts`; portal `pages/principal/*` read capabilities from the generated client. Errors via `DomainException` with registered codes in the `ErrorCode` enum style `DOMAIN.CATEGORY.SPECIFIC` (`ACCESS.CEILING.EXCEEDED`, `ACCESS.DUTY.CONFLICT`, `ACCESS.GRANTOR.STALE`, `ACCESS.OPERATION.UNAVAILABLE`; none exists in `backend/src/common/errors/error-codes.ts` today). Naming: `*.helper.ts`, `*.service.ts`. Portal files at most 300 lines. Generated code untouched. Consistent with features 26 (audit atomicity, event catch-up), 29, 31, 32 which consume capabilities.

---

## UX Content, Design System & Accessibility

Web: MUI v7 (`sx`/`styled()`, existing tokens): `DataGrid`-style Access table, `Dialog` for grant/narrow/revoke with an effect preview ("Maria will no longer be able to mark Grade 5 attendance at Hillside School from 1 Nov 08:00"), `Stepper` for the exit checklist, `Chip`s for scope. Information architecture: People -> person -> Access; actions the actor cannot delegate are absent (not greyed). Microcopy plain and specific: "You can grant only what you can do yourself." / "Access removed. They can no longer open this page or its data." / "Notification could not be sent. The access is active; send the message again." Localisation: operation and scope descriptions are keys; dates in school timezone; RTL-ready logical layout. Low bandwidth: paginated list, no heavy assets. WCAG 2.2 AA: keyboard-complete dialogs and tables, date/time pickers operable by keyboard and screen reader, 4.5:1 contrast, status not colour-only; tested with axe (Playwright), NVDA and TalkBack where applicable.

---

## Compliance & Data Governance

**Data classes.** Principal identifiers, role/grant assignments and grant events (internal personal data of staff); no learner data. **Minimisation.** Grants store ids and scopes, not profile details. **Lawful basis / consent.** Employment contract/legitimate interest of the school as controller (LB-08 matrix); no consent flow needed for access administration. **Retention and deletion.** Grant events are audit facts retained per schedule; on rights handling a principal reference may be pseudonymised, never the event. **Subject access / export.** A staff member can see their own effective access and its history. **Cross-border.** None added. **Processor obligations.** Supabase/Vercel unchanged. **Audit trail.** Atomic grant events; denied-escalation counts; exit-fence work-item reports. Links: LB-08, OWNER-GRANT-001, `BP-AUDIT-ATOMICITY-001`.

---

## Documentation & Support

Hosted first-operator delivery: `INV-AUTHZ-090` and
`docs/deployment/HOSTED_BOOTSTRAP.md` define the protected one-time CLI
ceremony. `scripts/hosted-operator-bootstrap.test.mjs` exercises the production
SQL with hostile PGlite fixtures;
`platform-operator-bootstrap.capped-read.spec.ts` keeps both CLI paths closed
after any prior bootstrap. This is a deployment bootstrap fact, not ordinary API
grant issuance or activation approval.

Update `docs/architecture/RBAC.md` (grants, ceilings, five-role catalogue, no wildcard or rank), Swagger decorators and regenerated OpenAPI/clients; school administrator guide "Giving, narrowing and removing access" and "When someone leaves"; runbooks listed under Observability; release notes: role labels no longer grant access (display-only) and revoked access applies at the next protected boundary; training note on separation of duties; support script using the effective-access explainer; `PLATFORM_INVARIANTS_SPEC.md` clauses for fail-closed metadata and label inertness (SPECIFY step with the first fix).

---

## Blueprint Reconciliation

BLUEPRINT.md sections 2.3 (identity, principal, membership and relation), 4.5 (role, relationship and capability mode), 4.6 (authorization enforcement), 8.1 (staff identity and access boundaries), 8.5 (grievance, safeguarding and exit) and 13.3 (capability-driven information architecture) are the sources: `BP-CAND-0045`, `0128`, `0131..0135`, `0138`, `0142`, `0220`, `0243`, `0360`, all `ACCEPTED` future specifications; canonical Blueprint approval still awaits the captured independent review.

### Source spans

| Candidate | BLUEPRINT.md lines | Section | Owning requirement | Reviewed outcome | Disposition |
|---|---|---|---|---|---|
| `BP-CAND-0045` | 414-416 | 2. Canonical Domain & Persistence Model > 2.3 Identity, principal, membership and relationships | `BP-GRANT-ISSUE-001` | Grant provenance and scope determine authority rather than title. | ACCEPTED |
| `BP-CAND-0128` | 1137-1144 | 4. Identity, Session & Capability Authorization > 4.5 Role, Relationship & Capability Model > Refresh, logout, | `BP-BLUEPRINT-0128-001` | Role names cannot create universal authority. | ACCEPTED |
| `BP-CAND-0131` | 1164-1169 | 4. Identity, Session & Capability Authorization > 4.5 Role, Relationship & Capability Model > Role assignment | `BP-GRANT-ISSUE-001` | Grant requests cannot self-elevate or cross scope. | ACCEPTED |
| `BP-CAND-0132` | 1170-1172 | 4. Identity, Session & Capability Authorization > 4.5 Role, Relationship & Capability Model > Role assignment | `BP-GRANT-ISSUE-001` | Grant creation has one durable version under concurrency. | ACCEPTED |
| `BP-CAND-0133` | 1173-1174 | 4. Identity, Session & Capability Authorization > 4.5 Role, Relationship & Capability Model > Role assignment | `BP-GRANT-ISSUE-001` | Grant notification cannot masquerade as acceptance or use. | ACCEPTED |
| `BP-CAND-0134` | 1179-1186 | 4. Identity, Session & Capability Authorization > 4.5 Role, Relationship & Capability Model > Role assignment | `BP-CUSTOM-ROLE-COMPOSITION-001` | Custom role composition preserves all restrictive conditions. | ACCEPTED |
| `BP-CAND-0135` | 1191-1195 | 4. Identity, Session & Capability Authorization > 4.6 Authorization Enforcement > Role assignment | `BP-BLUEPRINT-0135-001` | NestJS authorizes asynchronous and direct business paths consistently. | ACCEPTED |
| `BP-CAND-0138` | 1207-1209 | 4. Identity, Session & Capability Authorization > 4.6 Authorization Enforcement > Protected boundary | `BP-BLUEPRINT-0138-001` | Missing authorization metadata fails closed. | ACCEPTED |
| `BP-CAND-0142` | 1235-1242 | 4. Identity, Session & Capability Authorization > 4.6 Authorization Enforcement > Independent proof | `BP-BLUEPRINT-0142-001` | Authorization evidence uses independently constructed adverse fixtures. | ACCEPTED |
| `BP-CAND-0220` | 1838-1842 | 8. Staff & HR Management > 8.1 Staff identity, employment and access boundaries > Independent proof | `BP-GRANT-ISSUE-001` | Hiring and staff exit do not implicitly grant or erase application authority. | ACCEPTED |
| `BP-CAND-0243` | 1971-1981 | 8. Staff & HR Management > 8.5 Grievance, safeguarding and exit candidate > Independent proof | `BP-SESSION-REVOKE-001` | Exit coordinates separate security, custody, payroll and record duties. | ACCEPTED |
| `BP-CAND-0360` | 2830-2836 | 13. UI/UX & Service Design > 13.3 Capability-driven information architecture > Independent proof | `BP-RELEASE-OPERATIONS-001` | Navigation reflects current operation and principal capability intersection. | ACCEPTED |

### Contradictions and resolutions

| # | BLUEPRINT.md / source statement | Conflicts with | Resolution | Status |
|---|---|---|---|---|
| C1 | Repo authorizes by role label and rank ceilings (`user_roles.role`, `assertInviterCanGrant`, `role-mutation-policy.ts`, `revoke-role-ceiling.ts`, `platform_admin` in content allow-lists) | CLAUDE.md rule 10 and OWNER-GRANT-001: role labels/rank/wildcards never create authority | Migrate to operation grants via dual-write, report-only diff and enforce; labels become display-only | OPEN (decision OWNER-GRANT-001; LB-21 proof; D3 tasks) |
| C2 | BLUEPRINT.md grant text (0045, 0131) mentions "high-rank title" | Rank not an authority source | Scenarios use rank only as the adverse fixture; valid scoped low-rank capability succeeds without wildcard | Resolved |
| C3 | `BP-GRANT-NARROW-001` is specified in PRODUCT_SPEC | Profile list B: "Disabled; revoke and reissue instead" | Spec retained complete; enabled only by owner decision; V1 uses revoke-and-reissue | Resolved (OWNER-GRANT-001, profile section 3B) |
| C4 | `BP-CUSTOM-ROLE-COMPOSITION-001` expects a custom role UI | OWNER-GRANT-001 fixes exactly five roles for release 1 | Custom roles not enabled in V1; control proved for the five-role catalogue by fixtures | Resolved |
| C5 | AC `BP-BLUEPRINT-0220/0243` mention payslip access and payroll recovery at exit | Payroll is disabled in V1 | Criteria are carried now so exit fencing is correct when payroll is enabled; V1 proves the fence with employment and academic/financial history retention | Resolved |
| C6 | `BP-GRANT-REVOKE-AC-001` defers to `BP-REVOCATION-001` (owned by BPA-TENANCY-LIFECYCLE) | Ownership split | This feature proves the grant-side behavior; lifecycle-wide revocation proofs live there | Resolved by scoping |
| C7 | Graph write paths for D4 include portal principal pages but no portal test files | Anchors for UI cases are `new_paths` | Declared; catalogue boundary amendment | OPEN (catalogue reconciliation of decision anchors `PRODUCT-D3-BPA-PRINCIPAL-CAPABILITIES::decision` and `PRODUCT-D4-BPA-PRINCIPAL-CAPABILITIES::decision` in PRODUCT_DEVELOPMENT_PLAN.md; owner: engineering lead) |

---

## Acceptance Criteria (Gherkin)

### US-30.1 — Role names and ranks never create authority; missing metadata denies

#### Scenario: BP-BLUEPRINT-0128-AC-001: Assign owner/platform-admin/nurse labels without exact operation/resource grants and deny protected

*   **Given** a principal holding a high-rank role label (owner, platform admin or nurse) and no exact operation or resource grant
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale-grantor, cross-school and revoked actors
*   **When** owner, platform-admin and nurse labels are assigned to principals who hold no exact operation or resource grant, and each requests protected data (learner health, finance, grades)
*   **Then** every request is denied
*   **And** role rank alone never bypasses school or purpose restrictions
*   **And** a principal with a valid exact grant for one school succeeds only in that school and for that purpose
*   **And** the outcome is recorded against `BP-BLUEPRINT-0128-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0138-AC-001: Remove relationship, purpose, time, MFA or duty condition from a protected operation and require

*   **Given** a protected operation requiring relationship, purpose, time, MFA and duty conditions
*   **When** each condition is removed, one at a time, from a request that was previously allowed
*   **Then** the operation denies in every case
*   **And** it never falls back to role rank or tenant-only access
*   **And** an operation declared without authorization metadata fails closed and fails the CI registry check
*   **And** the outcome is recorded against `BP-BLUEPRINT-0138-AC-001` and its evidence appears in the Test Coverage Map

---

#### Scenario: BP-BLUEPRINT-0128-AC-001 (platform operator): a role row without a live grant is refused (FR-040, FR-041, FR-042)

*   **Given** principals holding only a `platform_admin` role row: with no grant, with a revoked grant, with an expired grant, and a school user whose row is scoped to their tenant
*   **When** each calls every route that requires the platform role
*   **Then** every route refuses every one of them
*   **And** a tenant-less principal holding the row and a live platform-operator grant is answered as before
*   **And** a revoked operator creates no invoice against a school, and a school user with a tenant-scoped row changes no other school's plan

#### Scenario: BP-BLUEPRINT-0128-AC-001 (platform vendor): aggregates only, never a school or a person (FR-043)

*   **Given** a `vendor` row filed in a school's tenant, and a tenant-less principal with a `vendor` row
*   **When** each calls every route that names the vendor or the platform role
*   **Then** the school account is refused everywhere
*   **And** the tenant-less vendor reads only platform-wide metrics, the subscription summary and the plan catalogue
*   **And** neither reads the principal transfer list, which carries other schools' names and e-mail addresses

---

### US-30.2 — Every path authorizes consistently, proved with independent fixtures

#### Scenario: BP-BLUEPRINT-0135-AC-001: Invoke request, replay, event, export, file, job and provider effect directly with revoked authority

*   **Given** an actor whose authority was revoked and a counterpart actor with valid scoped authority
*   **When** each invokes a request, a replay, an event, an export, a file read, a job and a provider effect directly
*   **Then** each of the seven paths independently denies new work for the revoked actor
*   **And** the valid scoped counterpart succeeds on every path
*   **And** no stored token, cached authorization or retained payload supplies the revoked authority
*   **And** the outcome is recorded against `BP-BLUEPRINT-0135-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0142-AC-001: Remove each live capability/elevation/scope check across direct and delayed paths

*   **Given** separately constructed authorized and forbidden fixtures for each live capability, elevation and scope check, on direct and delayed paths
*   **When** each check is removed in turn (mutation)
*   **Then** the fixture outcome flips so success is distinguishable from denial
*   **And** a check whose removal changes no fixture result is reported as unproved and fails the gate
*   **And** the outcome is recorded against `BP-BLUEPRINT-0142-AC-001` and its evidence appears in the Test Coverage Map

---

### US-30.3 — Issue a grant no wider than the grantor's delegation authority

#### Scenario: BP-GRANT-ISSUE-AC-001: Self-escalation, sibling-school scope, conflicting duty, stale grantor and concurrent duplicate are

*   **Given** a school administrator with a delegation ceiling and a target principal in the same and in a sibling school
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale-grantor, cross-school and revoked actors
*   **When** an administrator attempts self-escalation, a sibling-school grant, a conflicting duty combination, a grant with a stale grantor and a concurrent duplicate
*   **Then** each is denied before an active grant appears
*   **And** a valid scoped grant within the ceiling creates exactly one provenance-bearing grant
*   **And** the outcome is recorded against `BP-GRANT-ISSUE-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0045-R01-AC-001: Give a high-rank title an expired or wrong-school grant

*   **Given** a school administrator with a delegation ceiling and a target principal in the same and in a sibling school
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale-grantor, cross-school and revoked actors
*   **When** a principal with a high-rank title holds an expired grant, and another holds a grant for the wrong school, and each acts
*   **Then** both are denied
*   **And** a principal with a valid scoped low-rank capability succeeds without any wildcard
*   **And** the outcome is recorded against `BP-BLUEPRINT-0045-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0131-R01-AC-001: Supply a caller-selected ceiling, privileged role, foreign school or forbidden duty combination

*   **Given** a school administrator with a delegation ceiling and a target principal in the same and in a sibling school
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale-grantor, cross-school and revoked actors
*   **When** the request supplies a caller-selected ceiling, a privileged role, a foreign school or a forbidden duty combination
*   **Then** NestJS derives the delegable scope from the grantor's own effective grants and ignores the supplied values
*   **And** the request is rejected before any active assignment exists
*   **And** the outcome is recorded against `BP-BLUEPRINT-0131-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0132-R01-AC-001: Race identical/conflicting assignments with one intent and lose acknowledgement

*   **Given** a school administrator with a delegation ceiling and a target principal in the same and in a sibling school
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale-grantor, cross-school and revoked actors
*   **When** identical and conflicting assignments are raced under one intent and the acknowledgement is lost
*   **Then** one provenance-bearing assignment or a typed conflict remains
*   **And** a retry cannot create a second grant
*   **And** the outcome is recorded against `BP-BLUEPRINT-0132-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0133-R01-AC-001: Create grant while notification provider fails

*   **Given** the notification provider is failing
*   **When** a grant is created
*   **Then** the grant state is preserved and the failed delivery is recorded separately
*   **And** notification success can never prove the recipient accepted or exercised the authority
*   **And** the outcome is recorded against `BP-BLUEPRINT-0133-R01-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0220-R01-AC-001: Hire a staff member without creating roles

*   **Given** a school administrator with a delegation ceiling and a target principal in the same and in a sibling school
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale-grantor, cross-school and revoked actors
*   **When** a staff member is hired without any role being created, and an exit is scheduled
*   **Then** hiring creates no grant or session
*   **And** at the effective boundary the configured grants and sessions are fenced
*   **And** employment and academic/financial history are retained
*   **And** the outcome is recorded against `BP-BLUEPRINT-0220-R01-AC-001` and its evidence appears in the Test Coverage Map

---

### US-30.4 — Narrow one live grant at a defined boundary

#### Scenario: BP-GRANT-NARROW-AC-001: Requests, caches, exports, downloads, queued work and events crossing the effective boundary

*   **Given** a live grant narrowed at an effective boundary
*   **When** requests, caches, exports, downloads, queued work and events cross the boundary
*   **Then** each observes the narrower scope
*   **And** initiated external effects enter restricted reconciliation
*   **And** the outcome is recorded against `BP-GRANT-NARROW-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0045-R02-AC-001: Give a high-rank title an expired or wrong-school grant

*   **Given** a grant narrowed to one school, and a high-rank title with an expired grant
*   **When** the principal acts in the narrowed-out school and in the retained school
*   **Then** the expired or wrong-school grant denies
*   **And** the valid scoped low-rank capability continues to succeed without a wildcard
*   **And** the outcome is recorded against `BP-BLUEPRINT-0045-R02-AC-001` and its evidence appears in the Test Coverage Map

---

### US-30.5 — Revoke one grant without deleting the principal or unrelated grants

#### Scenario: BP-GRANT-REVOKE-AC-001: Direct invocation, stale token, offline replay, job/event/file paths and reinstatement races

*   **Given** a principal with several grants, one of which is revoked at an effective boundary, and an exiting staff member with payroll recovery pending
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale-grantor, cross-school and revoked actors
*   **When** a grant is revoked and the operation is invoked directly, with a stale token, by offline replay, through a job, an event and a file path, and a reinstatement races the revocation
*   **Then** every path denies at the next protected boundary (`BP-REVOCATION-001`)
*   **And** the reinstatement race resolves to one versioned outcome
*   **And** the principal and unrelated grants remain
*   **And** the outcome is recorded against `BP-GRANT-REVOKE-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0045-R03-AC-001: Give a high-rank title an expired or wrong-school grant

*   **Given** a principal with several grants, one of which is revoked at an effective boundary, and an exiting staff member with payroll recovery pending
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale-grantor, cross-school and revoked actors
*   **When** a revoked high-rank grant, an expired grant and a wrong-school grant are used, and a valid scoped low-rank capability is used
*   **Then** the revoked, expired and wrong-school grants deny
*   **And** the valid scoped capability succeeds without a wildcard
*   **And** the outcome is recorded against `BP-BLUEPRINT-0045-R03-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0220-R02-AC-001: Hire a staff member without creating roles

*   **Given** an employee with configured grants and sessions and a scheduled exit
*   **When** the effective exit boundary passes
*   **Then** configured grants and sessions are fenced at that boundary
*   **And** employment and academic/financial history are retained
*   **And** the outcome is recorded against `BP-BLUEPRINT-0220-R02-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0243-R02-AC-001: At effective exit revoke specified access at next boundary

*   **Given** an exiting staff member with a payslip entitlement, an indeterminate payroll payment, assets, a handover and retention duties, and an interruption during the exit job
*   **When** the effective exit time arrives
*   **Then** the specified access is revoked at the next protected boundary
*   **And** authorized payslip access and indeterminate payroll recovery are preserved
*   **And** each asset, handover and retention work item is reported separately and resumes after the interruption
*   **And** the outcome is recorded against `BP-BLUEPRINT-0243-R02-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-BLUEPRINT-0360-R02-AC-001: A revoked entitlement or relationship removes the action and direct URL/deep-link/server

*   **Given** a principal with several grants, one of which is revoked at an effective boundary, and an exiting staff member with payroll recovery pending
*   **And** a two-tenant, two-sibling-school fixture with separately constructed authorized, forbidden, stale-grantor, cross-school and revoked actors
*   **When** an entitlement or relationship is revoked and the user tries the action through navigation, a direct URL, a deep link, a server read and an offline replay
*   **Then** the action is removed from the interface
*   **And** the direct URL, deep link, server read and offline replay all deny it
*   **And** hidden navigation alone never satisfies the case
*   **And** the outcome is recorded against `BP-BLUEPRINT-0360-R02-AC-001` and its evidence appears in the Test Coverage Map

---

### US-30.6 — Custom role composition preserves every restriction

#### Scenario: BP-CUSTOM-ROLE-COMPOSITION-AC-001: Compose two grants where one forbids a safeguarded learner purpose

*   **Given** grant A forbids a safeguarded learner purpose and grant B allows the same operation
*   **When** an administrator composes both into one custom role and opens the composer
*   **Then** the union does not erase the denial and the safeguarded purpose stays forbidden
*   **And** the composer shows each grant's exact scope
*   **And** it lists only operations the administrator may delegate
*   **And** the outcome is recorded against `BP-CUSTOM-ROLE-COMPOSITION-AC-001` and its evidence appears in the Test Coverage Map

---

### School-named approvers (FR-019 to FR-028)

These scenarios have no register acceptance id yet; the register owner assigns them. Until then they are named by their requirement.

#### Scenario: FR-019: only a listed approver family exists

*   **Given** the closed list of approver families
*   **When** a wildcard, a role label, a catalogued operation id or an unknown value is used as a family
*   **Then** it is refused before any read or write

#### Scenario: FR-020: only the school's own administrator names or withdraws

*   **Given** a school administrator, a platform operator, an administrator of a sibling school and an administrator whose grant ended
*   **When** each tries to name an approver for the school
*   **Then** only the current, active, stepped-up, unimpersonated administrator of that exact school succeeds
*   **And** neither an administrator nor an operator holds approval power without being named

#### Scenario: FR-021: nobody names or withdraws themselves

*   **Given** a school with one person who is its administrator
*   **When** that person tries to name themself, or to withdraw their own nomination
*   **Then** both are refused and no history row is written

#### Scenario: FR-022: approval ends when the person leaves the school

*   **Given** a named approver
*   **When** they stop being an active member of that school
*   **Then** every later approval check refuses them

#### Scenario: FR-022: a staff member by grant is a school member

*   **Given** a person who holds a live staff role grant at the school and no role label row there
*   **When** the school administrator names them as an approver
*   **Then** they are named and the approval check admits them
*   **And** a staff grant at a sibling school or of another tenant, or one that has ended or been revoked, admits no naming
*   **And** once their staff grant is revoked or ends they no longer count as an approver or as a usable nominee

#### Scenario: FR-023: a nomination has a finite future window and a reason

*   **Given** a school administrator naming another person
*   **When** the window is unbounded, empty or starts in the past, or the reason is blank or longer than 500 characters
*   **Then** it is refused with its stable code and nothing is written

#### Scenario: FR-024: one live nomination, and a retried intent is stable

*   **Given** a live or scheduled nomination
*   **When** the same intent is retried, the intent is reused for a changed request, or a second or conflicting nomination is made
*   **Then** the retry returns the first result and the others are refused

#### Scenario: FR-025: history is append-only, including exit and erasure

*   **Given** a nomination that a withdrawal, a scheduled exit or a data erasure ends
*   **When** it is ended
*   **Then** a revocation, an event and an audit row are appended and the nomination row is unchanged
*   **And** ending it again does nothing
*   **And** the database refuses an update or deletion of the row

#### Scenario: FR-026: the check decides on the database clock, after the lock

*   **Given** a consumer that checks inside its own read-committed transaction
*   **When** a revocation commits, or the window ends, while the check waits for the school grant lock
*   **Then** the check refuses
*   **And** a consumer cannot supply an evaluation time, a root database client or a higher isolation level

#### Scenario: FR-027: nobody usable is named

*   **Given** the only person named for a family has left the school
*   **When** another person's approval is checked
*   **Then** the refusal is `APPROVER_NOT_NAMED_YET` with the prompt to invite and name an approver

#### Scenario: FR-028: nobody approves their own work

*   **Given** a named approver and a piece of work with known or unknown authors
*   **When** the approver is one of the authors, or the authors are unknown
*   **Then** the approval is refused with its stable code

#### Scenario: FR-029: every family a lifecycle asks for can be named

*   **Given** a family that a consuming lifecycle asks a school to name a person for
*   **When** the school's administrator names another person for it
*   **Then** that person passes the check and a second person does not
*   **And** a platform or release authority name, or a second spelling, is refused with `APPROVER_FAMILY_UNKNOWN`

#### Scenario: FR-030: the school names and withdraws an approver over HTTP

*   **Given** the school's administrator with a fresh step-up, and a colleague in the same school
*   **When** the administrator names the colleague for a family, repeats the request, and later withdraws it
*   **Then** one nomination and one withdrawal are recorded
*   **And** naming themselves, a missing step-up, a missing intent or key, and a release runtime are each refused

#### Scenario: FR-031: a nomination with no start begins now

*   **Given** a nomination request with no start
*   **When** it is applied and then retried
*   **Then** it starts at the database time read under the lock and the retry returns the same nomination

#### Scenario: FR-032: the school lists its nominations

*   **Given** nominations in two schools
*   **When** one school's administrator lists them
*   **Then** only that school's rows are returned, at most 100 a page, each with its state

#### Scenario: FR-033: a write rests on an answer taken in its transaction

*   **Given** a module about to write on an approval
*   **When** it asks without a transaction, or for another tenant
*   **Then** the check refuses

#### Scenario: FR-034: one person has one spelling, and no id means no answer

*   **Given** a person named at one school
*   **When** their id is sent again in capitals, or a school or person id is absent or empty
*   **Then** no second nomination exists and nothing is admitted or ended

#### Scenario: FR-034: letter case changes no writer's lock or answer

*   **Given** a person holding a duty that a recorded pair forbids beside the one being given
*   **When** any grant writer receives a tenant, school or person id in lower case, capitals or mixed case
*   **Then** it takes the same locks and gives the same refusal as for the canonical spelling

#### Scenario: FR-035: a tenant-wide duty counts

*   **Given** a forbidden pair between a duty held tenant-wide and an approver family
*   **When** the person is named for that family
*   **Then** the naming is refused

#### Scenario: FR-037: a duty given after the naming bars the approval

*   **Given** a named person and a forbidden pair with their family
*   **When** they are later given the other duty
*   **Then** the check no longer admits them

#### Scenario: FR-038: the pair is refused at the grant, whichever came first

*   **Given** a person named at a school and a forbidden pair with their family
*   **When** the other duty is issued or reinstated tenant-wide
*   **Then** it is refused and nothing is written

#### Scenario: FR-039: only a signed manifest for the school opens the naming routes

*   **Given** a release-restricted runtime
*   **When** no manifest, or one that does not list the operation, or one for another school, covers the session's school
*   **Then** the route is refused and nothing is written
*   **And** a signed manifest for that school listing the operation admits it

#### Scenario: FR-036: no permission read decides on part of a list

*   **Given** a person holding more duties, or a family holding more approvers, than one check reads
*   **When** a grant or a lookup reaches that ceiling
*   **Then** it refuses by name and writes nothing

#### Scenario: FR-036: an exit removes everything, whatever its size

*   **Given** a leaver with a grant scheduled for later and more nominations than one page
*   **When** the exit runs
*   **Then** every unended grant it does not preserve is ended, scheduled ones included, with no ceiling
*   **And** a nomination that cannot be ended keeps neither the other grants nor the sessions alive

#### Scenario: FR-036: a long history does not stop an exit

*   **Given** a leaver with hundreds of withdrawn nominations and a role grant
*   **When** the scheduled exit runs
*   **Then** the role grant is revoked and the exit completes

---

## Test Coverage Map

One row per `ac_map` entry of every graph task; the same rows, in the same order, are in `features/anchors/BPA-PRINCIPAL-CAPABILITIES.json`. D1 rows are specification traces; D2-D5 rows are executable. Anchors whose file is not in the task's declared write paths are listed under `new_paths` in the anchors file and in the open items of this feature. New files that do not exist in the repository today and are created by their owning task inside its declared write paths: `backend/src/common/graph-principal-capabilities-policy-helper.ts` and its `.spec.ts` (D2), `backend/src/common/graph-principal-capabilities-acceptance.spec.ts` (D5); the three portal tests under `apps/portal/src/tests/pages/principal/` (D4) are new and listed under `new_paths`.

| Scenario | Task | Requirement | AC | Executable anchor |
|---|---|---|---|---|
| BP-BLUEPRINT-0128-AC-001: Assign owner/platform-admin/nurse labels without exact operation/resource grants and deny protected | D1 | `BP-BLUEPRINT-0128-001` | `BP-BLUEPRINT-0128-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0135-AC-001: Invoke request, replay, event, export, file, job and provider effect directly with revoked authority | D1 | `BP-BLUEPRINT-0135-001` | `BP-BLUEPRINT-0135-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0138-AC-001: Remove relationship, purpose, time, MFA or duty condition from a protected operation and require | D1 | `BP-BLUEPRINT-0138-001` | `BP-BLUEPRINT-0138-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0142-AC-001: Remove each live capability/elevation/scope check across direct and delayed paths | D1 | `BP-BLUEPRINT-0142-001` | `BP-BLUEPRINT-0142-AC-001` | `SPEC-CASE requirement-trace` |
| BP-CUSTOM-ROLE-COMPOSITION-AC-001: Compose two grants where one forbids a safeguarded learner purpose | D1 | `BP-CUSTOM-ROLE-COMPOSITION-001` | `BP-CUSTOM-ROLE-COMPOSITION-AC-001` | `SPEC-CASE requirement-trace` |
| BP-GRANT-ISSUE-AC-001: Self-escalation, sibling-school scope, conflicting duty, stale grantor and concurrent duplicate are | D1 | `BP-GRANT-ISSUE-001` | `BP-GRANT-ISSUE-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0045-R01-AC-001: Give a high-rank title an expired or wrong-school grant | D1 | `BP-GRANT-ISSUE-001` | `BP-BLUEPRINT-0045-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0131-R01-AC-001: Supply a caller-selected ceiling, privileged role, foreign school or forbidden duty combination | D1 | `BP-GRANT-ISSUE-001` | `BP-BLUEPRINT-0131-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0132-R01-AC-001: Race identical/conflicting assignments with one intent and lose acknowledgement | D1 | `BP-GRANT-ISSUE-001` | `BP-BLUEPRINT-0132-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0133-R01-AC-001: Create grant while notification provider fails | D1 | `BP-GRANT-ISSUE-001` | `BP-BLUEPRINT-0133-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0220-R01-AC-001: Hire a staff member without creating roles | D1 | `BP-GRANT-ISSUE-001` | `BP-BLUEPRINT-0220-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-GRANT-NARROW-AC-001: Requests, caches, exports, downloads, queued work and events crossing the effective boundary | D1 | `BP-GRANT-NARROW-001` | `BP-GRANT-NARROW-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0045-R02-AC-001: Give a high-rank title an expired or wrong-school grant | D1 | `BP-GRANT-NARROW-001` | `BP-BLUEPRINT-0045-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-GRANT-REVOKE-AC-001: Direct invocation, stale token, offline replay, job/event/file paths and reinstatement races | D1 | `BP-GRANT-REVOKE-001` | `BP-GRANT-REVOKE-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0045-R03-AC-001: Give a high-rank title an expired or wrong-school grant | D1 | `BP-GRANT-REVOKE-001` | `BP-BLUEPRINT-0045-R03-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0220-R02-AC-001: Hire a staff member without creating roles | D1 | `BP-GRANT-REVOKE-001` | `BP-BLUEPRINT-0220-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0243-R02-AC-001: At effective exit revoke specified access at next boundary | D1 | `BP-GRANT-REVOKE-001` | `BP-BLUEPRINT-0243-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0360-R02-AC-001: A revoked entitlement or relationship removes the action and direct URL/deep-link/server | D1 | `BP-GRANT-REVOKE-001` | `BP-BLUEPRINT-0360-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0128-AC-001: Assign owner/platform-admin/nurse labels without exact operation/resource grants and deny protected | D2 | `BP-BLUEPRINT-0128-001` | `BP-BLUEPRINT-0128-AC-001` | `JEST-CASE backend/src/common/graph-principal-capabilities-policy-helper.spec.ts::policy: BP-BLUEPRINT-0128-AC-001: Assign owner/platform-admin/nurse labels without exact operation/resource grants and deny protected` |
| BP-BLUEPRINT-0135-AC-001: Invoke request, replay, event, export, file, job and provider effect directly with revoked authority | D2 | `BP-BLUEPRINT-0135-001` | `BP-BLUEPRINT-0135-AC-001` | `JEST-CASE backend/src/common/graph-principal-capabilities-policy-helper.spec.ts::policy: BP-BLUEPRINT-0135-AC-001: Invoke request, replay, event, export, file, job and provider effect directly with revoked authority` |
| BP-BLUEPRINT-0138-AC-001: Remove relationship, purpose, time, MFA or duty condition from a protected operation and require | D2 | `BP-BLUEPRINT-0138-001` | `BP-BLUEPRINT-0138-AC-001` | `JEST-CASE backend/src/common/graph-principal-capabilities-policy-helper.spec.ts::policy: BP-BLUEPRINT-0138-AC-001: Remove relationship, purpose, time, MFA or duty condition from a protected operation and require` |
| BP-BLUEPRINT-0142-AC-001: Remove each live capability/elevation/scope check across direct and delayed paths | D2 | `BP-BLUEPRINT-0142-001` | `BP-BLUEPRINT-0142-AC-001` | `JEST-CASE backend/src/common/graph-principal-capabilities-policy-helper.spec.ts::policy: BP-BLUEPRINT-0142-AC-001: Remove each live capability/elevation/scope check across direct and delayed paths` |
| BP-CUSTOM-ROLE-COMPOSITION-AC-001: Compose two grants where one forbids a safeguarded learner purpose | D2 | `BP-CUSTOM-ROLE-COMPOSITION-001` | `BP-CUSTOM-ROLE-COMPOSITION-AC-001` | `JEST-CASE backend/src/common/graph-principal-capabilities-policy-helper.spec.ts::policy: BP-CUSTOM-ROLE-COMPOSITION-AC-001: Compose two grants where one forbids a safeguarded learner purpose` |
| BP-GRANT-ISSUE-AC-001: Self-escalation, sibling-school scope, conflicting duty, stale grantor and concurrent duplicate are | D2 | `BP-GRANT-ISSUE-001` | `BP-GRANT-ISSUE-AC-001` | `JEST-CASE backend/src/common/graph-principal-capabilities-policy-helper.spec.ts::policy: BP-GRANT-ISSUE-AC-001: Self-escalation, sibling-school scope, conflicting duty, stale grantor and concurrent duplicate are` |
| BP-BLUEPRINT-0045-R01-AC-001: Give a high-rank title an expired or wrong-school grant | D2 | `BP-GRANT-ISSUE-001` | `BP-BLUEPRINT-0045-R01-AC-001` | `JEST-CASE backend/src/common/graph-principal-capabilities-policy-helper.spec.ts::policy: BP-BLUEPRINT-0045-R01-AC-001: Give a high-rank title an expired or wrong-school grant` |
| BP-BLUEPRINT-0131-R01-AC-001: Supply a caller-selected ceiling, privileged role, foreign school or forbidden duty combination | D2 | `BP-GRANT-ISSUE-001` | `BP-BLUEPRINT-0131-R01-AC-001` | `JEST-CASE backend/src/common/graph-principal-capabilities-policy-helper.spec.ts::policy: BP-BLUEPRINT-0131-R01-AC-001: Supply a caller-selected ceiling, privileged role, foreign school or forbidden duty combination` |
| BP-BLUEPRINT-0132-R01-AC-001: Race identical/conflicting assignments with one intent and lose acknowledgement | D2 | `BP-GRANT-ISSUE-001` | `BP-BLUEPRINT-0132-R01-AC-001` | `JEST-CASE backend/src/common/graph-principal-capabilities-policy-helper.spec.ts::policy: BP-BLUEPRINT-0132-R01-AC-001: Race identical/conflicting assignments with one intent and lose acknowledgement` |
| BP-BLUEPRINT-0133-R01-AC-001: Create grant while notification provider fails | D2 | `BP-GRANT-ISSUE-001` | `BP-BLUEPRINT-0133-R01-AC-001` | `JEST-CASE backend/src/common/graph-principal-capabilities-policy-helper.spec.ts::policy: BP-BLUEPRINT-0133-R01-AC-001: Create grant while notification provider fails` |
| BP-BLUEPRINT-0220-R01-AC-001: Hire a staff member without creating roles | D2 | `BP-GRANT-ISSUE-001` | `BP-BLUEPRINT-0220-R01-AC-001` | `JEST-CASE backend/src/common/graph-principal-capabilities-policy-helper.spec.ts::policy: BP-BLUEPRINT-0220-R01-AC-001: Hire a staff member without creating roles` |
| BP-GRANT-NARROW-AC-001: Requests, caches, exports, downloads, queued work and events crossing the effective boundary | D2 | `BP-GRANT-NARROW-001` | `BP-GRANT-NARROW-AC-001` | `JEST-CASE backend/src/common/graph-principal-capabilities-policy-helper.spec.ts::policy: BP-GRANT-NARROW-AC-001: Requests, caches, exports, downloads, queued work and events crossing the effective boundary` |
| BP-BLUEPRINT-0045-R02-AC-001: Give a high-rank title an expired or wrong-school grant | D2 | `BP-GRANT-NARROW-001` | `BP-BLUEPRINT-0045-R02-AC-001` | `JEST-CASE backend/src/common/graph-principal-capabilities-policy-helper.spec.ts::policy: BP-BLUEPRINT-0045-R02-AC-001: Give a high-rank title an expired or wrong-school grant` |
| BP-GRANT-REVOKE-AC-001: Direct invocation, stale token, offline replay, job/event/file paths and reinstatement races | D2 | `BP-GRANT-REVOKE-001` | `BP-GRANT-REVOKE-AC-001` | `JEST-CASE backend/src/common/graph-principal-capabilities-policy-helper.spec.ts::policy: BP-GRANT-REVOKE-AC-001: Direct invocation, stale token, offline replay, job/event/file paths and reinstatement races` |
| BP-BLUEPRINT-0045-R03-AC-001: Give a high-rank title an expired or wrong-school grant | D2 | `BP-GRANT-REVOKE-001` | `BP-BLUEPRINT-0045-R03-AC-001` | `JEST-CASE backend/src/common/graph-principal-capabilities-policy-helper.spec.ts::policy: BP-BLUEPRINT-0045-R03-AC-001: Give a high-rank title an expired or wrong-school grant` |
| BP-BLUEPRINT-0220-R02-AC-001: Hire a staff member without creating roles | D2 | `BP-GRANT-REVOKE-001` | `BP-BLUEPRINT-0220-R02-AC-001` | `JEST-CASE backend/src/common/graph-principal-capabilities-policy-helper.spec.ts::policy: BP-BLUEPRINT-0220-R02-AC-001: Hire a staff member without creating roles` |
| BP-BLUEPRINT-0243-R02-AC-001: At effective exit revoke specified access at next boundary | D2 | `BP-GRANT-REVOKE-001` | `BP-BLUEPRINT-0243-R02-AC-001` | `JEST-CASE backend/src/common/graph-principal-capabilities-policy-helper.spec.ts::policy: BP-BLUEPRINT-0243-R02-AC-001: At effective exit revoke specified access at next boundary` |
| BP-BLUEPRINT-0360-R02-AC-001: A revoked entitlement or relationship removes the action and direct URL/deep-link/server | D2 | `BP-GRANT-REVOKE-001` | `BP-BLUEPRINT-0360-R02-AC-001` | `JEST-CASE backend/src/common/graph-principal-capabilities-policy-helper.spec.ts::policy: BP-BLUEPRINT-0360-R02-AC-001: A revoked entitlement or relationship removes the action and direct URL/deep-link/server` |
| BP-BLUEPRINT-0128-AC-001: Assign owner/platform-admin/nurse labels without exact operation/resource grants and deny protected | D3 | `BP-BLUEPRINT-0128-001` | `BP-BLUEPRINT-0128-AC-001` | `JEST-CASE backend/src/auth/roles.guard.spec.ts::primitive: BP-BLUEPRINT-0128-AC-001: Assign owner/platform-admin/nurse labels without exact operation/resource grants and deny protected` |
| BP-BLUEPRINT-0135-AC-001: Invoke request, replay, event, export, file, job and provider effect directly with revoked authority | D3 | `BP-BLUEPRINT-0135-001` | `BP-BLUEPRINT-0135-AC-001` | `JEST-CASE backend/src/auth/guard-precedence.spec.ts::primitive: BP-BLUEPRINT-0135-AC-001: Invoke request, replay, event, export, file, job and provider effect directly with revoked authority` |
| BP-BLUEPRINT-0138-AC-001: Remove relationship, purpose, time, MFA or duty condition from a protected operation and require | D3 | `BP-BLUEPRINT-0138-001` | `BP-BLUEPRINT-0138-AC-001` | `JEST-CASE backend/src/auth/permission-check.policy.spec.ts::primitive: BP-BLUEPRINT-0138-AC-001: Remove relationship, purpose, time, MFA or duty condition from a protected operation and require` |
| BP-BLUEPRINT-0142-AC-001: Remove each live capability/elevation/scope check across direct and delayed paths | D3 | `BP-BLUEPRINT-0142-001` | `BP-BLUEPRINT-0142-AC-001` | `JEST-CASE backend/src/auth/assignable-role-reachability.spec.ts::primitive: BP-BLUEPRINT-0142-AC-001: Remove each live capability/elevation/scope check across direct and delayed paths` |
| BP-CUSTOM-ROLE-COMPOSITION-AC-001: Compose two grants where one forbids a safeguarded learner purpose | D3 | `BP-CUSTOM-ROLE-COMPOSITION-001` | `BP-CUSTOM-ROLE-COMPOSITION-AC-001` | `JEST-CASE backend/src/auth/role-implications.spec.ts::primitive: BP-CUSTOM-ROLE-COMPOSITION-AC-001: Compose two grants where one forbids a safeguarded learner purpose` |
| BP-GRANT-ISSUE-AC-001: Self-escalation, sibling-school scope, conflicting duty, stale grantor and concurrent duplicate are | D3 | `BP-GRANT-ISSUE-001` | `BP-GRANT-ISSUE-AC-001` | `JEST-CASE backend/src/auth/role-mutation-policy.organization-scope.spec.ts::primitive: BP-GRANT-ISSUE-AC-001: Self-escalation, sibling-school scope, conflicting duty, stale grantor and concurrent duplicate are` |
| BP-BLUEPRINT-0045-R01-AC-001: Give a high-rank title an expired or wrong-school grant | D3 | `BP-GRANT-ISSUE-001` | `BP-BLUEPRINT-0045-R01-AC-001` | `JEST-CASE backend/src/auth/roles-guard-organization-scope.spec.ts::primitive: BP-BLUEPRINT-0045-R01-AC-001: Give a high-rank title an expired or wrong-school grant` |
| BP-BLUEPRINT-0131-R01-AC-001: Supply a caller-selected ceiling, privileged role, foreign school or forbidden duty combination | D3 | `BP-GRANT-ISSUE-001` | `BP-BLUEPRINT-0131-R01-AC-001` | `JEST-CASE backend/src/auth/role-context-scope.helper.spec.ts::primitive: BP-BLUEPRINT-0131-R01-AC-001: Supply a caller-selected ceiling, privileged role, foreign school or forbidden duty combination` |
| BP-BLUEPRINT-0132-R01-AC-001: Race identical/conflicting assignments with one intent and lose acknowledgement | D3 | `BP-GRANT-ISSUE-001` | `BP-BLUEPRINT-0132-R01-AC-001` | `JEST-CASE backend/src/auth/auth.integration.spec.ts::primitive: BP-BLUEPRINT-0132-R01-AC-001: Race identical/conflicting assignments with one intent and lose acknowledgement` |
| BP-BLUEPRINT-0133-R01-AC-001: Create grant while notification provider fails | D3 | `BP-GRANT-ISSUE-001` | `BP-BLUEPRINT-0133-R01-AC-001` | `JEST-CASE backend/src/auth/roles.controller.spec.ts::primitive: BP-BLUEPRINT-0133-R01-AC-001: Create grant while notification provider fails` |
| BP-BLUEPRINT-0220-R01-AC-001: Hire a staff member without creating roles | D3 | `BP-GRANT-ISSUE-001` | `BP-BLUEPRINT-0220-R01-AC-001` | `JEST-CASE backend/src/auth/principal-transfer-role.helper.spec.ts::primitive: BP-BLUEPRINT-0220-R01-AC-001: Hire a staff member without creating roles` |
| BP-GRANT-NARROW-AC-001: Requests, caches, exports, downloads, queued work and events crossing the effective boundary | D3 | `BP-GRANT-NARROW-001` | `BP-GRANT-NARROW-AC-001` | `JEST-CASE backend/src/auth/role-context-scope.helper.spec.ts::primitive: BP-GRANT-NARROW-AC-001: Requests, caches, exports, downloads, queued work and events crossing the effective boundary` |
| BP-BLUEPRINT-0045-R02-AC-001: Give a high-rank title an expired or wrong-school grant | D3 | `BP-GRANT-NARROW-001` | `BP-BLUEPRINT-0045-R02-AC-001` | `JEST-CASE backend/src/auth/roles-guard-organization-scope.spec.ts::primitive: BP-BLUEPRINT-0045-R02-AC-001: Give a high-rank title an expired or wrong-school grant` |
| BP-GRANT-REVOKE-AC-001: Direct invocation, stale token, offline replay, job/event/file paths and reinstatement races | D3 | `BP-GRANT-REVOKE-001` | `BP-GRANT-REVOKE-AC-001` | `JEST-CASE backend/src/auth/revoke-role-ceiling.spec.ts::primitive: BP-GRANT-REVOKE-AC-001: Direct invocation, stale token, offline replay, job/event/file paths and reinstatement races` |
| BP-BLUEPRINT-0045-R03-AC-001: Give a high-rank title an expired or wrong-school grant | D3 | `BP-GRANT-REVOKE-001` | `BP-BLUEPRINT-0045-R03-AC-001` | `JEST-CASE backend/src/auth/supabase.guard.spec.ts::primitive: BP-BLUEPRINT-0045-R03-AC-001: Give a high-rank title an expired or wrong-school grant` |
| BP-BLUEPRINT-0220-R02-AC-001: Hire a staff member without creating roles | D3 | `BP-GRANT-REVOKE-001` | `BP-BLUEPRINT-0220-R02-AC-001` | `JEST-CASE backend/src/auth/principal-transfer-role.helper.spec.ts::primitive: BP-BLUEPRINT-0220-R02-AC-001: Hire a staff member without creating roles` |
| BP-BLUEPRINT-0243-R02-AC-001: At effective exit revoke specified access at next boundary | D3 | `BP-GRANT-REVOKE-001` | `BP-BLUEPRINT-0243-R02-AC-001` | `JEST-CASE backend/src/auth/session-tracking.helper.spec.ts::primitive: BP-BLUEPRINT-0243-R02-AC-001: At effective exit revoke specified access at next boundary` |
| BP-BLUEPRINT-0360-R02-AC-001: A revoked entitlement or relationship removes the action and direct URL/deep-link/server | D3 | `BP-GRANT-REVOKE-001` | `BP-BLUEPRINT-0360-R02-AC-001` | `JEST-CASE backend/src/auth/permission-check.policy.spec.ts::primitive: BP-BLUEPRINT-0360-R02-AC-001: A revoked entitlement or relationship removes the action and direct URL/deep-link/server` |
| BP-BLUEPRINT-0128-AC-001: Assign owner/platform-admin/nurse labels without exact operation/resource grants and deny protected | D4 | `BP-BLUEPRINT-0128-001` | `BP-BLUEPRINT-0128-AC-001` | `JEST-CASE backend/src/auth/roles-guard-organization-scope.spec.ts::journey: BP-BLUEPRINT-0128-AC-001: Assign owner/platform-admin/nurse labels without exact operation/resource grants and deny protected` |
| BP-BLUEPRINT-0135-AC-001: Invoke request, replay, event, export, file, job and provider effect directly with revoked authority | D4 | `BP-BLUEPRINT-0135-001` | `BP-BLUEPRINT-0135-AC-001` | `JEST-CASE backend/src/auth/auth-current-coverage-closure.spec.ts::journey: BP-BLUEPRINT-0135-AC-001: Invoke request, replay, event, export, file, job and provider effect directly with revoked authority` |
| BP-BLUEPRINT-0138-AC-001: Remove relationship, purpose, time, MFA or duty condition from a protected operation and require | D4 | `BP-BLUEPRINT-0138-001` | `BP-BLUEPRINT-0138-AC-001` | `JEST-CASE backend/src/auth/mfa-policy.guard.spec.ts::journey: BP-BLUEPRINT-0138-AC-001: Remove relationship, purpose, time, MFA or duty condition from a protected operation and require` |
| BP-BLUEPRINT-0142-AC-001: Remove each live capability/elevation/scope check across direct and delayed paths | D4 | `BP-BLUEPRINT-0142-001` | `BP-BLUEPRINT-0142-AC-001` | `JEST-CASE backend/src/auth/roles-guard-cross-tenant-resource-target.spec.ts::journey: BP-BLUEPRINT-0142-AC-001: Remove each live capability/elevation/scope check across direct and delayed paths` |
| BP-CUSTOM-ROLE-COMPOSITION-AC-001: Compose two grants where one forbids a safeguarded learner purpose | D4 | `BP-CUSTOM-ROLE-COMPOSITION-001` | `BP-CUSTOM-ROLE-COMPOSITION-AC-001` | `VITEST-CASE apps/portal/src/tests/pages/principal/RoleCompositionScope.test.tsx::journey: BP-CUSTOM-ROLE-COMPOSITION-AC-001: Compose two grants where one forbids a safeguarded learner purpose` |
| BP-GRANT-ISSUE-AC-001: Self-escalation, sibling-school scope, conflicting duty, stale grantor and concurrent duplicate are | D4 | `BP-GRANT-ISSUE-001` | `BP-GRANT-ISSUE-AC-001` | `JEST-CASE backend/src/auth/roles.controller.spec.ts::journey: BP-GRANT-ISSUE-AC-001: Self-escalation, sibling-school scope, conflicting duty, stale grantor and concurrent duplicate are` |
| BP-BLUEPRINT-0045-R01-AC-001: Give a high-rank title an expired or wrong-school grant | D4 | `BP-GRANT-ISSUE-001` | `BP-BLUEPRINT-0045-R01-AC-001` | `JEST-CASE backend/src/auth/roles.guard.spec.ts::journey: BP-BLUEPRINT-0045-R01-AC-001: Give a high-rank title an expired or wrong-school grant` |
| BP-BLUEPRINT-0131-R01-AC-001: Supply a caller-selected ceiling, privileged role, foreign school or forbidden duty combination | D4 | `BP-GRANT-ISSUE-001` | `BP-BLUEPRINT-0131-R01-AC-001` | `JEST-CASE backend/src/auth/roles-permissions.controller.spec.ts::journey: BP-BLUEPRINT-0131-R01-AC-001: Supply a caller-selected ceiling, privileged role, foreign school or forbidden duty combination` |
| BP-BLUEPRINT-0132-R01-AC-001: Race identical/conflicting assignments with one intent and lose acknowledgement | D4 | `BP-GRANT-ISSUE-001` | `BP-BLUEPRINT-0132-R01-AC-001` | `JEST-CASE backend/src/auth/roles.controller.spec.ts::journey: BP-BLUEPRINT-0132-R01-AC-001: Race identical/conflicting assignments with one intent and lose acknowledgement` |
| BP-BLUEPRINT-0133-R01-AC-001: Create grant while notification provider fails | D4 | `BP-GRANT-ISSUE-001` | `BP-BLUEPRINT-0133-R01-AC-001` | `VITEST-CASE apps/portal/src/tests/pages/principal/GrantNotificationState.test.tsx::journey: BP-BLUEPRINT-0133-R01-AC-001: Create grant while notification provider fails` |
| BP-BLUEPRINT-0220-R01-AC-001: Hire a staff member without creating roles | D4 | `BP-GRANT-ISSUE-001` | `BP-BLUEPRINT-0220-R01-AC-001` | `JEST-CASE backend/src/principal/principal-hod-assignment.helper.spec.ts::journey: BP-BLUEPRINT-0220-R01-AC-001: Hire a staff member without creating roles` |
| BP-GRANT-NARROW-AC-001: Requests, caches, exports, downloads, queued work and events crossing the effective boundary | D4 | `BP-GRANT-NARROW-001` | `BP-GRANT-NARROW-AC-001` | `JEST-CASE backend/src/auth/auth-permission-organization-scope.spec.ts::journey: BP-GRANT-NARROW-AC-001: Requests, caches, exports, downloads, queued work and events crossing the effective boundary` |
| BP-BLUEPRINT-0045-R02-AC-001: Give a high-rank title an expired or wrong-school grant | D4 | `BP-GRANT-NARROW-001` | `BP-BLUEPRINT-0045-R02-AC-001` | `JEST-CASE backend/src/auth/roles.guard.spec.ts::journey: BP-BLUEPRINT-0045-R02-AC-001: Give a high-rank title an expired or wrong-school grant` |
| BP-GRANT-REVOKE-AC-001: Direct invocation, stale token, offline replay, job/event/file paths and reinstatement races | D4 | `BP-GRANT-REVOKE-001` | `BP-GRANT-REVOKE-AC-001` | `JEST-CASE backend/src/auth/role-context-delete.helper.spec.ts::journey: BP-GRANT-REVOKE-AC-001: Direct invocation, stale token, offline replay, job/event/file paths and reinstatement races` |
| BP-BLUEPRINT-0045-R03-AC-001: Give a high-rank title an expired or wrong-school grant | D4 | `BP-GRANT-REVOKE-001` | `BP-BLUEPRINT-0045-R03-AC-001` | `JEST-CASE backend/src/auth/roles.guard.spec.ts::journey: BP-BLUEPRINT-0045-R03-AC-001: Give a high-rank title an expired or wrong-school grant` |
| BP-BLUEPRINT-0220-R02-AC-001: Hire a staff member without creating roles | D4 | `BP-GRANT-REVOKE-001` | `BP-BLUEPRINT-0220-R02-AC-001` | `JEST-CASE backend/src/principal/principal-hod-assignment.helper.spec.ts::journey: BP-BLUEPRINT-0220-R02-AC-001: Hire a staff member without creating roles` |
| BP-BLUEPRINT-0243-R02-AC-001: At effective exit revoke specified access at next boundary | D4 | `BP-GRANT-REVOKE-001` | `BP-BLUEPRINT-0243-R02-AC-001` | `JEST-CASE backend/src/auth/auth-session.controller.spec.ts::journey: BP-BLUEPRINT-0243-R02-AC-001: At effective exit revoke specified access at next boundary` |
| BP-BLUEPRINT-0360-R02-AC-001: A revoked entitlement or relationship removes the action and direct URL/deep-link/server | D4 | `BP-GRANT-REVOKE-001` | `BP-BLUEPRINT-0360-R02-AC-001` | `VITEST-CASE apps/portal/src/tests/pages/principal/RevokedEntitlementNavigation.test.tsx::journey: BP-BLUEPRINT-0360-R02-AC-001: A revoked entitlement or relationship removes the action and direct URL/deep-link/server` |
| BP-BLUEPRINT-0128-AC-001: Assign owner/platform-admin/nurse labels without exact operation/resource grants and deny protected | D5 | `BP-BLUEPRINT-0128-001` | `BP-BLUEPRINT-0128-AC-001` | `JEST-CASE backend/src/common/graph-principal-capabilities-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0128-AC-001: Assign owner/platform-admin/nurse labels without exact operation/resource grants and deny protected` |
| BP-BLUEPRINT-0135-AC-001: Invoke request, replay, event, export, file, job and provider effect directly with revoked authority | D5 | `BP-BLUEPRINT-0135-001` | `BP-BLUEPRINT-0135-AC-001` | `JEST-CASE backend/src/common/graph-principal-capabilities-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0135-AC-001: Invoke request, replay, event, export, file, job and provider effect directly with revoked authority` |
| BP-BLUEPRINT-0138-AC-001: Remove relationship, purpose, time, MFA or duty condition from a protected operation and require | D5 | `BP-BLUEPRINT-0138-001` | `BP-BLUEPRINT-0138-AC-001` | `JEST-CASE backend/src/common/graph-principal-capabilities-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0138-AC-001: Remove relationship, purpose, time, MFA or duty condition from a protected operation and require` |
| BP-BLUEPRINT-0142-AC-001: Remove each live capability/elevation/scope check across direct and delayed paths | D5 | `BP-BLUEPRINT-0142-001` | `BP-BLUEPRINT-0142-AC-001` | `JEST-CASE backend/src/common/graph-principal-capabilities-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0142-AC-001: Remove each live capability/elevation/scope check across direct and delayed paths` |
| BP-CUSTOM-ROLE-COMPOSITION-AC-001: Compose two grants where one forbids a safeguarded learner purpose | D5 | `BP-CUSTOM-ROLE-COMPOSITION-001` | `BP-CUSTOM-ROLE-COMPOSITION-AC-001` | `JEST-CASE backend/src/common/graph-principal-capabilities-acceptance.spec.ts::acceptance: BP-CUSTOM-ROLE-COMPOSITION-AC-001: Compose two grants where one forbids a safeguarded learner purpose` |
| BP-GRANT-ISSUE-AC-001: Self-escalation, sibling-school scope, conflicting duty, stale grantor and concurrent duplicate are | D5 | `BP-GRANT-ISSUE-001` | `BP-GRANT-ISSUE-AC-001` | `JEST-CASE backend/src/common/graph-principal-capabilities-acceptance.spec.ts::acceptance: BP-GRANT-ISSUE-AC-001: Self-escalation, sibling-school scope, conflicting duty, stale grantor and concurrent duplicate are` |
| BP-BLUEPRINT-0045-R01-AC-001: Give a high-rank title an expired or wrong-school grant | D5 | `BP-GRANT-ISSUE-001` | `BP-BLUEPRINT-0045-R01-AC-001` | `JEST-CASE backend/src/common/graph-principal-capabilities-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0045-R01-AC-001: Give a high-rank title an expired or wrong-school grant` |
| BP-BLUEPRINT-0131-R01-AC-001: Supply a caller-selected ceiling, privileged role, foreign school or forbidden duty combination | D5 | `BP-GRANT-ISSUE-001` | `BP-BLUEPRINT-0131-R01-AC-001` | `JEST-CASE backend/src/common/graph-principal-capabilities-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0131-R01-AC-001: Supply a caller-selected ceiling, privileged role, foreign school or forbidden duty combination` |
| BP-BLUEPRINT-0132-R01-AC-001: Race identical/conflicting assignments with one intent and lose acknowledgement | D5 | `BP-GRANT-ISSUE-001` | `BP-BLUEPRINT-0132-R01-AC-001` | `JEST-CASE backend/src/common/graph-principal-capabilities-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0132-R01-AC-001: Race identical/conflicting assignments with one intent and lose acknowledgement` |
| BP-BLUEPRINT-0133-R01-AC-001: Create grant while notification provider fails | D5 | `BP-GRANT-ISSUE-001` | `BP-BLUEPRINT-0133-R01-AC-001` | `JEST-CASE backend/src/common/graph-principal-capabilities-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0133-R01-AC-001: Create grant while notification provider fails` |
| BP-BLUEPRINT-0220-R01-AC-001: Hire a staff member without creating roles | D5 | `BP-GRANT-ISSUE-001` | `BP-BLUEPRINT-0220-R01-AC-001` | `JEST-CASE backend/src/common/graph-principal-capabilities-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0220-R01-AC-001: Hire a staff member without creating roles` |
| BP-GRANT-NARROW-AC-001: Requests, caches, exports, downloads, queued work and events crossing the effective boundary | D5 | `BP-GRANT-NARROW-001` | `BP-GRANT-NARROW-AC-001` | `JEST-CASE backend/src/common/graph-principal-capabilities-acceptance.spec.ts::acceptance: BP-GRANT-NARROW-AC-001: Requests, caches, exports, downloads, queued work and events crossing the effective boundary` |
| BP-BLUEPRINT-0045-R02-AC-001: Give a high-rank title an expired or wrong-school grant | D5 | `BP-GRANT-NARROW-001` | `BP-BLUEPRINT-0045-R02-AC-001` | `JEST-CASE backend/src/common/graph-principal-capabilities-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0045-R02-AC-001: Give a high-rank title an expired or wrong-school grant` |
| BP-GRANT-REVOKE-AC-001: Direct invocation, stale token, offline replay, job/event/file paths and reinstatement races | D5 | `BP-GRANT-REVOKE-001` | `BP-GRANT-REVOKE-AC-001` | `JEST-CASE backend/src/common/graph-principal-capabilities-acceptance.spec.ts::acceptance: BP-GRANT-REVOKE-AC-001: Direct invocation, stale token, offline replay, job/event/file paths and reinstatement races` |
| BP-BLUEPRINT-0045-R03-AC-001: Give a high-rank title an expired or wrong-school grant | D5 | `BP-GRANT-REVOKE-001` | `BP-BLUEPRINT-0045-R03-AC-001` | `JEST-CASE backend/src/common/graph-principal-capabilities-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0045-R03-AC-001: Give a high-rank title an expired or wrong-school grant` |
| BP-BLUEPRINT-0220-R02-AC-001: Hire a staff member without creating roles | D5 | `BP-GRANT-REVOKE-001` | `BP-BLUEPRINT-0220-R02-AC-001` | `JEST-CASE backend/src/common/graph-principal-capabilities-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0220-R02-AC-001: Hire a staff member without creating roles` |
| BP-BLUEPRINT-0243-R02-AC-001: At effective exit revoke specified access at next boundary | D5 | `BP-GRANT-REVOKE-001` | `BP-BLUEPRINT-0243-R02-AC-001` | `JEST-CASE backend/src/common/graph-principal-capabilities-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0243-R02-AC-001: At effective exit revoke specified access at next boundary` |
| BP-BLUEPRINT-0360-R02-AC-001: A revoked entitlement or relationship removes the action and direct URL/deep-link/server | D5 | `BP-GRANT-REVOKE-001` | `BP-BLUEPRINT-0360-R02-AC-001` | `JEST-CASE backend/src/common/graph-principal-capabilities-acceptance.spec.ts::acceptance: BP-BLUEPRINT-0360-R02-AC-001: A revoked entitlement or relationship removes the action and direct URL/deep-link/server` |

### School-named approvers: rows not yet registered

These rows are NOT in `features/anchors/BPA-PRINCIPAL-CAPABILITIES.json` and are not part of the one-to-one table above; the anchors and registers owner adds acceptance ids and graph tasks. `NODE-CASE` files under `docs/evidence/` are run by hand with `node --test` and are in no gate.

| Scenario | Requirement | Executable anchor |
|---|---|---|
| FR-019: only a listed approver family exists | FR-019 | `JEST-CASE backend/src/approver-grants/approver-grants.spec.ts::has a closed, unique, additive family vocabulary and refuses wildcard/unknown/prototype values` |
| FR-020: only the school's own administrator names or withdraws | FR-020 | `JEST-CASE backend/src/approver-grants/approver-grants.spec.ts::only the current exact-school administrator may nominate: sibling` |
| FR-021: nobody names or withdraws themselves | FR-021 | `JEST-CASE backend/src/approver-grants/approver-grants.spec.ts::a school with exactly one person cannot bootstrap by self naming` |
| FR-022: approval ends when the person leaves the school | FR-022 | `JEST-CASE backend/src/approver-grants/approver-grants-refusals.spec.ts::refuses a named person with no membership` |
| FR-022: a staff member by grant is a school member | FR-022 | `JEST-CASE backend/src/approver-grants/approver-nominations.grant-member.http.spec.ts::names a staff member who holds only a role grant, and the approval check admits them` |
| FR-022: a revoked staff grant ends a nominee | FR-022 | `JEST-CASE backend/src/approver-grants/approver-nominations.grant-member.http.spec.ts::stops counting a nominee once their staff grant is revoked` |
| FR-023: a nomination has a finite future window and a reason | FR-023 | `JEST-CASE backend/src/approver-grants/approver-grants-refusals.spec.ts::refuses a window that ends at its start with its own code` |
| FR-024: one live nomination, and a retried intent is stable | FR-024 | `JEST-CASE backend/src/approver-grants/approver-grants.spec.ts::refuses conflicting duties across families and duplicate/scheduled nominations` |
| FR-025: history is append-only, including exit and erasure | FR-025 | `JEST-CASE backend/src/approver-grants/approver-grants-ending.spec.ts::appends revocation, event and audit for this school, scheduled nominations included, and changes no row` |
| FR-025: the exit adapter against the real schema | FR-025 | `NODE-CASE docs/evidence/approver-grants-persistence.test.mjs::the exit adapter ends live and scheduled nominations by appending, and a later run succeeds` |
| FR-025: the exit fence ends a named person by appending | FR-025 | `JEST-CASE backend/src/auth/principal-exit-fence.nomination.spec.ts::ends live and scheduled nominations by appending and fences the rest` |
| FR-025: a transition aimed at a nomination id is refused | FR-025 | `JEST-CASE backend/src/auth/principal-grant-transitions.service.nomination.spec.ts::still refuses when the actor could delegate the nomination operation` |
| FR-025: the erasure adapter against the real schema | FR-025 | `NODE-CASE docs/evidence/approver-grants-persistence.test.mjs::the erasure adapter ends a nomination only through the appending path` |
| FR-026: the check decides on the database clock, after the lock | FR-026 | `JEST-CASE backend/src/approver-grants/approver-grants-clock.spec.ts::locks, then reads the clock, then reads the grants, all on the supplied transaction` |
| FR-026: a revocation commits while the check waits | FR-026 | `NODE-CASE docs/evidence/approver-grants-lock-race.test.mjs::a revocation that commits while the check waits on the lock is seen` |
| FR-027: nobody usable is named | FR-027 | `JEST-CASE backend/src/approver-grants/approver-grants-refusals.spec.ts::asks others to invite and name an approver when the only nominee has left the school` |
| FR-027: the prompt reaches the screen | FR-027 | `JEST-CASE backend/src/approver-grants/approver-grants-wire.spec.ts::sends the not-named-yet code with the invite-and-name prompt through the production error filter` |
| FR-028: nobody approves their own work | FR-028 | `JEST-CASE backend/src/approver-grants/approver-grants-refusals.spec.ts::refuses a named approver on work they authored, alone or with others` |
| FR-029: every family a lifecycle asks for can be named | FR-029 | `JEST-CASE backend/src/approver-grants/approver-grants-families.spec.ts::the named person passes; a second person, family or school does not` |
| FR-029: an unlisted or unresolvable family at a call site fails the census | FR-029 | `JEST-CASE backend/src/approver-grants/approver-family-census.spec.ts::reads the production sources of backend/src and finds no failure` |
| FR-030: the school names and withdraws an approver over HTTP | FR-030 | `JEST-CASE backend/src/approver-grants/approver-nominations.http.spec.ts::names a colleague once, withdraws once, and answers only declared fields` |
| FR-031: a nomination with no start begins now | FR-031 | `JEST-CASE backend/src/approver-grants/approver-nominations.http.spec.ts::starts at the database time and a retry returns the same one` |
| FR-032: the school lists its nominations | FR-032 | `JEST-CASE backend/src/approver-grants/approver-nominations.http.spec.ts::returns only this school, each row with its state, without a step-up` |
| FR-033: a write rests on an answer taken in its transaction | FR-033 | `JEST-CASE backend/src/approver-grants/approver-grants-write-path.spec.ts::refuses a call with no transaction, before any read` |
| FR-034: one person has one spelling, and no id means no answer | FR-034 | `JEST-CASE backend/src/approver-grants/approver-grants-ids.spec.ts::writes no second nomination for the same person in capitals` |
| FR-034: letter case changes no writer's lock or answer | FR-034 | `JEST-CASE backend/src/auth/grant-writer-ids.census.spec.ts::walks every registered grant writer, and no other` |
| FR-035: a tenant-wide duty counts | FR-035 | `JEST-CASE backend/src/approver-grants/approver-grants-duty-rules.spec.ts::refuses a nomination against a duty held tenant-wide` |
| FR-037: a duty given after the naming bars the approval | FR-037 | `JEST-CASE backend/src/approver-grants/approver-grants-duty-rules.spec.ts::stops admitting when the other duty is given at the school` |
| FR-038: the pair is refused at the grant, whichever came first | FR-038 | `JEST-CASE backend/src/auth/principal-grant-issue.person-duty.spec.ts::is refused behind a long withdrawn history` |
| FR-039: only a signed manifest for the school opens the naming routes | FR-039 | `JEST-CASE backend/src/approver-grants/approver-nominations.release.http.spec.ts::admits all three once a signed manifest for the school lists them` |
| FR-036: no permission read decides on part of a list | FR-036 | `JEST-CASE backend/src/auth/bounded-permission-reads.spec.ts::refuses at 201 and writes nothing` |
| FR-036: an exit removes everything, whatever its size | FR-036 | `JEST-CASE backend/src/auth/principal-exit-fence.revocation.spec.ts::ends a grant that has not started, so it never becomes live` |
| FR-036: a long history does not stop an exit | FR-036 | `JEST-CASE backend/src/auth/principal-exit-fence.nomination.spec.ts::completes for a leaver with 200 withdrawn nominations, and ends the role grant` |

---

### Operator roster and signal draft: rows not yet registered

These rows are NOT in `features/anchors/BPA-PRINCIPAL-CAPABILITIES.json` and are not part of the one-to-one table above. PROVISIONAL (order O97).

| Scenario | Requirement | Executable anchor |
|---|---|---|
| AS-R8-AC1: each refusal of the installed roster source, and the good file | FR-092 | owed |
| AS-R8-AC2: a signed roster admits the named operator on a real route and refuses another | FR-092 | owed |
| AS-R9-AC1: a release-restricted runtime refuses the draft route | FR-093 | `JEST-CASE backend/src/common/guards/release-operation-disabled.census.G5.5.spec.ts` (red until its pins file is updated) |
| AS-R9-AC2: a rostered drafter stores, another operator approves, the drafter is refused | FR-093 | owed on the mounted route; `backend/src/auth/role-grants/authority-source.operator-drafts.repo-contract.test.ts` covers the drafter records |
| AS-R10-AC1: each read and a write refused without a live stored grant, admitted with it | FR-094 | `JEST-CASE backend/src/cohort-profiles/operator-reads-grant.repo-contract.test.ts` |
| AS-R10-AC2: a grant without a roster entry is answered no operator screen | FR-094 | `JEST-CASE backend/src/ux-journeys/staging-operator-projection.INV-AUTHZ-045.spec.ts::INV-AUTHZ-045 FR-009b the staging projection for the platform operator FR-094 AS-R10-AC2: a live grant with no roster entry is answered no operator screen` |

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file and its anchors file):

```text
Implement Feature 30 from @features/feature-30-principal-capabilities.md on branch `feature/30-principal-capabilities`.

Use @features/anchors/BPA-PRINCIPAL-CAPABILITIES.json as the executable contract: every row is a test in the named file with the quoted case name; files outside a task's declared write paths are in `new_paths` (portal tests under apps/portal/src/tests/pages/principal/).
Order: policy helper (D2) -> grant model, ceiling derivation, narrowing/revocation transitions, per-path re-check and fail-closed metadata registry (D3) -> portal Access/Exit pages and capability-driven principal pages (D4) -> acceptance (D5).
Rules: authority only from effective-dated scoped grants of catalogued operations; never from labels, rank or wildcard; tenant AND school predicates on every query; ceilings derived on the server; revoke is never disabled; grant and audit fact commit atomically; notification state is separate.
Migrate with dual-write and report-only diff before enforcing. Regenerate OpenAPI/clients through the pinned scripts; canonical backend verification `run` then `check`; god-file caps apply.
Do not implement behavior not in this spec.
```

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPA-PRINCIPAL-CAPABILITIES.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPA-PRINCIPAL-CAPABILITIES`: `backend/src/auth/principal-capabilities.controller.ts`, `backend/src/auth/principal-capabilities.helper.ts`, `backend/src/auth/dto/principal-capabilities.dto.ts`
- `PRODUCT-D4-BPA-PRINCIPAL-CAPABILITIES`: `apps/portal/src/pages/principal/GrantNotificationState.tsx`, `apps/portal/src/pages/principal/RevokedEntitlementNavigation.tsx`, `apps/portal/src/pages/principal/RoleCompositionScope.tsx`, `apps/portal/src/routes/principal.routes.tsx`

---

## Definition of Done

- [ ] every anchor in `features/anchors/BPA-PRINCIPAL-CAPABILITIES.json` implemented and passing in its canonical check (D2 helper spec, D3 primitives, D4 journeys, D5 acceptance); no anchor weakened to pass
- [ ] migrations applied and reversible; OpenAPI + generated TypeScript and Dart clients regenerated through the pinned scripts and the whole diff reviewed
- [ ] isolation / authorization negative tests pass (two tenants, two sibling leaves, separately constructed authorized and forbidden actors)
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] independent authorized/forbidden fixtures exist for every live capability, elevation and scope check in the enabled operation set, each with a mutation proof (delete the check, watch the fixture flip)
- [ ] CI fails if any controller operation lacks authorization metadata (fail-closed registry)
- [ ] cross-instance revocation test: revoke on A, B denies at the next protected boundary regardless of token expiry
- [ ] no portal or Flutter code defines a role hierarchy; visible actions derive from server capabilities (semgrep rule)
- [ ] LB-21 evidence: the platform operator is denied every school-content operation

---

## Out of Scope

- Tenant/school isolation of data reads and pagination completeness: [BPA-TENANT-ISOLATION](feature-37-tenant-isolation.md).
- Lifecycle-wide revocation, tenant restriction and containment: [BPA-TENANCY-LIFECYCLE](feature-36-tenancy-lifecycle.md).
- Invitations, principal binding and account ceremonies: [BPA-IDENTITY-RELATIONSHIPS](feature-21-identity-relationships.md), [BPA-AUTH-CEREMONIES](feature-05-auth-ceremonies.md).
- Session credentials, BFF cookie and native credential custody: [BPA-WEB-NATIVE-CREDENTIALS](feature-42-web-native-credentials.md), feature 26 [BPA-NATIVE-SESSION-CUSTODY](feature-26-native-session-custody.md).
- Employment records, hire and exit as HR facts: [BPA-EMPLOYMENT-RELATIONSHIPS](feature-17-employment-relationships.md) and feature 32 (this feature only fences grants and sessions at exit).
- Payroll payslip and recovery behavior itself: feature 29 [BPA-PAYROLL](feature-29-payroll.md).
- Custom roles beyond the five-role catalogue and narrowing in V1: disabled until the owner enables them.
- Notification provider delivery: [BPA-COMMUNICATION-MODERATION](feature-09-communication-moderation.md).

---

## Release Status

| Row | Standing in FIRST_SCHOOL_PORTAL_V1 | Evidence |
|---|---|---|
| `BP-GRANT-ISSUE-001` | **Proposed for enablement** (list A row 13 of a DRAFT, unapproved profile; activation state `NOT_LISTED` until the owner approves the profile and the ADR-007 envelope enables it) | Profile section 3A; OWNER-GRANT-001; LB-05 |
| `BP-GRANT-REVOKE-001` | **Proposed for enablement** (list A row 14 of the DRAFT profile; `NOT_LISTED` until approval and the ADR-007 envelope); with `BP-SESSION-REVOKE-001` this is staff exit | Profile section 3A |
| `BP-GRANT-NARROW-001` | Owner-decision candidate, recommended **disabled** ("revoke and reissue instead") | Profile section 3B |
| `BP-CUSTOM-ROLE-COMPOSITION-001`, `BP-BLUEPRINT-0128/0135/0138/0142-001` | Full-scope rows (register profile FULL_SCOPE_PROPOSAL_UNAPPROVED), not in lists A, B or C or the profile's control list; this package still proves the four controls for every enabled operation because enabled `BP-GRANT-ISSUE-001` and `BP-GRANT-REVOKE-001` depend on them, while custom-role composition itself is not enabled | Register; OWNER-GRANT-001 |
| Role catalogue | Five roles (+ exam officer if LB-07 requires) | OWNER-GRANT-001 |

**Waiting on owner decisions:** signed PROFILE-R1 (LB-05), exam-officer role (LB-07), narrowing and custom roles (OWNER-GRANT-001 reversal conditions), ADR-007 envelope and catalogue (LB-09, LB-10). **Post-launch:** narrowing, custom roles, group-root topologies beyond standalone, delegated support access with time-bound approval.

### Register standing of each bound requirement

Generated from `PRODUCT_REQUIREMENT_REGISTER.csv` and `FIRST_SCHOOL_PORTAL_V1.md` (sections 3A, 3B, 3C and the control-prerequisite list); the register disposition `APPROVED_REQUIREMENT` is a preparer's label, not approval.

| Requirement | Kind | Register profile | FIRST_SCHOOL_PORTAL_V1 standing |
|---|---|---|---|
| `BP-BLUEPRINT-0128-001` | CONTROL_PREREQUISITE | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in lists A, B or C: full-scope row, disabled |
| `BP-BLUEPRINT-0135-001` | CONTROL_PREREQUISITE | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in lists A, B or C: full-scope row, disabled |
| `BP-BLUEPRINT-0138-001` | CONTROL_PREREQUISITE | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in lists A, B or C: full-scope row, disabled |
| `BP-BLUEPRINT-0142-001` | CONTROL_PREREQUISITE | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in lists A, B or C: full-scope row, disabled |
| `BP-CUSTOM-ROLE-COMPOSITION-001` | ATOMIC_REQUIREMENT | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in lists A, B or C: full-scope row, disabled |
| `BP-GRANT-ISSUE-001` | ATOMIC_REQUIREMENT | PILOT_TEMPLATE_UNAPPROVED | Proposed list A row 13 (DRAFT profile; not enabled until approval and ADR-007 envelope) |
| `BP-GRANT-NARROW-001` | ATOMIC_REQUIREMENT | PILOT_TEMPLATE_UNAPPROVED | Owner-decision candidate (list B), disabled unless the packet enables it |
| `BP-GRANT-REVOKE-001` | ATOMIC_REQUIREMENT | PILOT_TEMPLATE_UNAPPROVED | Proposed list A row 14 (DRAFT profile; not enabled until approval and ADR-007 envelope) |

**Activation blockers from the register (generated).** 8 of the 8 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? This section answers it for this feature without claiming any state the evidence does not yet support.

### 1. Specification integrity

Evidence: 18 PRODUCT_SPEC acceptance entries across eight requirements; BLUEPRINT.md (`BP-CAND-0045`, `0128`, `0131..0135`, `0138`, `0142`, `0220`, `0243`, `0360`, ACCEPTED); OWNER-GRANT-001 (five roles, no wildcard or rank), LB-05 list A rows 13/14, LB-06-F09, LB-21; CLAUDE.md rules 8 and 10; ADR-006; RBAC.md; the observed repo state (label/rank ceilings). Limits stated: the exact capability vocabulary awaits the LB-09 catalogue and the exam-officer role depends on LB-07.

**Falsifiers (evidence that would prove this specification wrong):**

- Any operation in the enabled set is reachable by a principal holding only a role label or rank, or without authorization metadata.
- A revoked actor obtains new effects through any of the seven paths, or revocation on one instance is not denied on another at the next protected boundary.
- A grantor issues a grant wider than their own ceiling, or a duty-conflicting combination, or two grants appear from one intent.
- A deleted live check changes no fixture result (the fixture is not independent).
- The five-role catalogue cannot express a duty at the first school without widening (OWNER-GRANT-001 reversal condition).

### 2. Implementation conformance

Chain, kept whole for every one of the 18 acceptance entries: requirement (FR list) -> acceptance criterion (Gherkin scenario) -> decision (owner decisions and ADRs in Related and Blueprint Reconciliation) -> implementation boundary (graph tasks `PRODUCT-D2..D5-BPA-PRINCIPAL-CAPABILITIES` and the write paths in the anchors file) -> independent evidence (the anchor named in the Test Coverage Map, with a revert/restore mutation proof) -> production signal (Observability & Operations) -> recovery control (Failure Modes & Recovery and Rollout). The two fresh-process exact-repeat zeros required for code convergence are taken against the unchanged, content-addressed anchor set `features/anchors/BPA-PRINCIPAL-CAPABILITIES.json`; learning may change this contract only before the zero anchor.

Detection: missing-metadata (CI zero), `authz_denied_total`, revocation propagation lag, escalation refusals (>= 5 per actor within 15 minutes), exit-fence stuck items. Containment: report-only mode during migration, per-operation flags (revoke never disabled), tenant restriction by the operator for containment. Reversal: return to report-only; grant events are append-only; unmapped legacy rows are surfaced, not guessed.

### 3. Completion path

| State | What makes it true for this feature |
|---|---|
| IMPLEMENTED | Grant model, ceiling derivation, transitions, per-path re-checks, metadata registry, portal Access/Exit pages and the label-to-grant migration (dual-write) are merged. |
| VERIFIED | All 18 acceptance entries x D2-D5 anchors pass with independent fixtures and a mutation proof per live check; cross-instance revocation test passes; LB-21 isolation proof (two tenants, two sibling leaves) passes. |
| CODE-CONVERGED | Engineering-graph `next` reports no open node; no label/rank authorization remains in enabled operations (semgrep ratchet). The INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H; anchor set `features/anchors/BPA-PRINCIPAL-CAPABILITIES.json`; no weakened or deleted anchor. |
| RELEASE-READY | OWNER-GRANT-001 catalogue mapped to the operation catalogue (LB-09); PROFILE-R1/R2 and TRUST-R1/R2 receipts signed; ADR-007 envelope accepted; LB-21 evidence retained. |
| PRODUCTION-COMPLETE | During the controlled-release observation window: zero unauthorized successes, every revocation effective at the next protected boundary, staff exit rehearsed end to end, no grant-store outage with stale-allow. |

**Owned follow-ups (nothing here may be FIXED-NOT-LIVE without a named owner action):**

- Owner: sign PROFILE-R1 and TRUST receipts so grant issue/revoke are enabled operations (LB-05, LB-10).
- School/owner: confirm whether an exam-officer role is needed (LB-07) and the finance duty-conflict rules.
- Owner: decide whether narrowing is enabled (default no) and whether a solo-administrator school needs compensating controls.
- Engineering lead: schedule LB-21 isolation proof and the label-to-grant migration steps; amend declared write paths for portal test files.
- Release lane: confirm the operator is denied every school-content operation (OWNER-GRANT-001 enforcement note).

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).
