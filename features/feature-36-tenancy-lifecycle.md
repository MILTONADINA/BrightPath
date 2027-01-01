# Feature: Tenancy Lifecycle: Provisioning Terms, Restriction, Cancellation, Deletion and Revocation

**Feature ID:** 36  
**BrightPath feature:** BPA-TENANCY-LIFECYCLE
**Branch pattern:** `feature/36-tenancy-lifecycle`  
**Status:** Draft  
**Created:** 2026-10-09  
**Input:** Make the tenant and school-leaf lifecycle (slug and domain claims, school create/rename/move/archive/transfer, subscription activation, trial, catalogue, suspend, restrict, cancel, delete, quota and revocation) safe, replay-proof and recoverable, so that no commercial label, request, cache or provider prompt creates authority and every stop leaves audit, recovery and retained records intact  
**Graph tasks:** PRODUCT-D1-BPA-TENANCY-LIFECYCLE (spec) · PRODUCT-D2..D5-BPA-TENANCY-LIFECYCLE (implementation)  
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-14](feature-14-domain-persistence.md) `PRODUCT-D3-BPA-DOMAIN-PERSISTENCE` (before this feature's D4/D5); [feature-15](feature-15-durable-process.md) `PRODUCT-D3-BPA-DURABLE-PROCESS` (before this feature's D4/D5); [feature-26](feature-26-native-session-custody.md) `PRODUCT-D3-BPA-NATIVE-SESSION-CUSTODY` (before this feature's D4/D5); [feature-31](feature-31-record-boundaries.md) `PRODUCT-D3-BPA-RECORD-BOUNDARIES` (before this feature's D4/D5); [feature-37](feature-37-tenant-isolation.md) `PRODUCT-D3-BPA-TENANT-ISOLATION` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Co-delivered cluster (mutual D3 prerequisites, delivered together): 01, 02, 05, 14, 15, 18, 19, 21, 30, 31, 37, 39, 42, 52, 73. Functional context (informative, not graph edges): none within this batch; consumed by [Feature 37 — Tenant Isolation](feature-37-tenant-isolation.md), [Feature 33 — Security Operations](feature-33-security-operations.md) and [Feature 38 — Transport](feature-38-transport.md); ADR-006 topology and OWNER-COMMERCIAL-001 terms gate activation
**Related:** PRODUCT_SPEC BP-TENANT-RESTRICT-001, BP-TENANT-CANCEL-001, BP-TENANT-DELETE-001, BP-SAAS-ACTIVATE-001/CATALOG/SUSPEND/TRIAL, BP-SCHOOL-CREATE/RENAME/MOVE/ARCHIVE-001, BP-STAFF-SCHOOL-TRANSFER-001, BP-TENANT-SLUG-CLAIM-001, BP-TENANT-DOMAIN-VERIFY-001, BP-QUOTA-RESERVATION-001, BP-REVOCATION-001, BP-BLUEPRINT-0098-001 (parents BP-TENANCY-001, BP-ENTITLEMENT-001); BLUEPRINT.md section 3 (3.1-3.10); ADR-006; owner decisions LB-04, LB-06-F05, LB-06-F10, LB-06-F12 and J-C09, OWNER-COMMERCIAL-001, LB-08; release profile FIRST_SCHOOL_PORTAL_V1 list A rows 2-3, list B (BP-TENANT-DELETE-001), list C and control BP-REVOCATION-001

---

## User Stories

### US-36.1: Revocation takes effect at the next protected boundary
**As a** school administrator or platform operator  
**I want** a removed or narrowed role, assignment, relationship, subscription, MFA elevation, school scope or permission to block new reads and effects immediately, while reconciliation, containment, dispute, safety and legal-rights paths stay available  
**So that** a cached claim, a second server instance or a queued offline intent can never preserve authority that was withdrawn, and an already-started external effect is never hidden or repeated

**Priority:** P1  
**Independent test:** Revoke on instance A while instance B holds a positive cache; B's next protected request denies new work. Revoke after a provider effect starts; the effect stays visibly indeterminate and reconcilable by the least-privileged actor  
**Acceptance scenarios:** see ### US-36.1 under Acceptance Criteria

### US-36.2: Activate a subscription only from approved terms and conclusive evidence
**As a** platform operator  
**I want** plan catalogue, trial and activation to depend only on an approved, versioned offer and, where required, a reconciled collection outcome  
**So that** a client request, an invoice, a provider prompt, a UI selection or plan text can never invent a free plan, extend a trial or grant an entitlement

**Priority:** P1  
**Independent test:** Provision with no approved offer; no plan, trial duration or feature appears. Replay a late callback for the wrong merchant; exactly one subscription reconciles  
**Acceptance scenarios:** see ### US-36.2 under Acceptance Criteria

### US-36.3: Restrict, suspend, cancel and delete without confusing them
**As a** platform operator  
**I want** restriction (and its lift), suspension, cancellation and deletion to be four distinct, audited transitions with effective times, notices and dependencies  
**So that** stopping service never deletes records, a single flag never erases pending recovery or audit, and deletion is identity-verified, resumable and data-class specific

**Priority:** P1  
**Independent test:** Restrict a tenant mid provider effect: new effects stop, dispute/export/reconciliation continue, nothing is deleted; lift it at an explicit time  
**Acceptance scenarios:** see ### US-36.3 under Acceptance Criteria

### US-36.4: Create, rename, move, archive and transfer schools under their leaf scope
**As a** group owner or tenant administrator  
**I want** school leaves to be created atomically with their profile, renamed as versions, moved only within the tenant topology, archived without losing history, and staff transferred between sibling schools  
**So that** a label, a failed insert, a cross-tenant parent or a one-sided authorization can never create orphan topology or widen access

**Priority:** P2  
**Independent test:** Fail the paired profile insert; no leaf organization remains. Retry concurrently; exactly one pair exists  
**Acceptance scenarios:** see ### US-36.4 under Acceptance Criteria

### US-36.5: Claim a slug and verify a domain without gaining access
**As a** tenant owner  
**I want to** reserve a unique slug and bind a custom domain through the exact provider challenge  
**So that** possession of a slug or a verified domain never grants a session, tenant or school authority, and stale or swapped proofs cannot bind a domain

**Priority:** P2  
**Independent test:** Race two identical slug claims; one namespace owner results. Replay a stale DNS proof; it cannot bind  
**Acceptance scenarios:** see ### US-36.5 under Acceptance Criteria

### US-36.6: Reserve quota without oversubscription and prove adverse tenancy paths
**As a** platform owner  
**I want** concurrent reservations of the last unit to yield one winner and the acceptance suite to cover bootstrap races, revocation between queue and effect, role-specific RLS and restore isolation with failing mutations  
**So that** quota cannot be oversubscribed across Vercel instances and the isolation claims are demonstrated by failing mutations rather than assumed

**Priority:** P1  
**Independent test:** Two instances reserve the last unit; one succeeds, the other is denied; an ambiguous external effect keeps its reservation until outcome proof  
**Acceptance scenarios:** see ### US-36.6 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-BLUEPRINT-0098-001): Tenancy acceptance MUST use separate principals across two tenants and sibling leaves and prove bootstrap races, revocation between queue and effect, role-specific RLS and restore isolation, each with a failing mutation.
- **FR-002** (BP-QUOTA-RESERVATION-001): Quota reservation MUST be atomic across instances: with one remaining unit exactly one concurrent reservation succeeds; an ambiguous external effect MUST retain its reservation until outcome proof permits release; the canonical student and staff creation sinks are fenced before INSERT.
- **FR-003** (BP-REVOCATION-001): Removing or narrowing a role, assignment, learner relationship, subscription, MFA elevation, school scope or profile permission MUST block new reads, disclosures and effects at the next protected backend boundary, using a durable authority generation so a warm instance with a positive cache denies new work, and before queued offline intent can execute.
  For tenant-scoped BFF sessions, INV-SEC-166 requires an immutable tenant/principal generation pair captured at creation: pre-change sessions remain refused after retry, refresh and step-up; a new sign-in after the last change reaches factor discovery and an otherwise authorized read on its first attempt, independently of instance cache history. Missing legacy snapshots require sign-in again; unavailable generation storage fails closed.
- **FR-004** (BP-REVOCATION-001): Revocation MUST NOT relabel, cancel, repeat or conceal an external effect already irreversibly initiated; the minimum separately authorized reconciliation, containment, dispute/correction, safety, legal-rights and recovery paths remain available for as long as their purpose and retention authority require and cannot start unrelated work.
- **FR-005** (BP-REVOCATION-001): Cached data and local intent MUST be locked, quarantined, exported or purged only under the applicable custody, retention and unsynced-intent policy; a revoked principal cannot use the exceptional paths.
- **FR-006** (BP-SAAS-ACTIVATE-001): A subscription MUST activate only from approved terms and any required conclusive collection outcome; a client request, invoice creation, provider acceptance, UI selection or plan text alone MUST NOT activate it or grant an operation entitlement.
- **FR-007** (BP-SAAS-ACTIVATE-001): Replay, late callback, wrong merchant/tenant and lost response MUST reconcile to exactly one subscription; with no approved commercial offer there MUST be no free plan, trial duration or feature activation, and a manipulated offer MUST NOT become terms.
- **FR-008** (BP-SAAS-CATALOG-001): An offer MUST be one approved, versioned plan/price/currency/tax/eligibility record presented to an eligible tenant or cohort; stale, wrong-country, wrong-currency, wrong-cohort, expired, unapproved or manipulated offers MUST NOT become subscription terms.
- **FR-008a** (operator release control, pending BP-OPERATOR-START-TRIAL-001, BP-OPERATOR-SUSPEND-TERMS-001, BP-OPERATOR-LIFT-TERMS-001): AC1. Only projected operator routes offer the tenant and subscription pickers and the existing trial, suspension and lift dialogs. Every write requests platform lifecycle elevation before sending. AC2. No support, school, tenant or ungranted caller; fail closed without verified roster or elevation. AC3. PROVISIONAL: missing lift evidence never permits manual identifiers or access to owner history. No new release selection or List C authority. AC4. Both surfaces compile within source limits. Proof: OperatorTerms.J032.test.tsx, EntitlementSuspension.FR-010.test.tsx, operator-release.http.spec.ts.
- **FR-008b** (operator release control, J032 trial start and J034 suspend, pending): AC1. Lifting any suspension in force MUST be possible from a list read of the chosen tenant's subscription (`GET /platform/tenants/:tenantId/subscriptions/:subscriptionId/suspensions`, at most 100), not only one made in the same visit; no identifier is typed. AC2. A lift MUST be refused to the operator who applied the suspension and write nothing; suspending takes effect at once. AC3. An operator holding only `saas.trial.start` MUST be able to choose a trial offer from `GET /platform/tenants/:tenantId/trial-offers`: approved, current, addressed to that tenant and carrying trial terms; never the operator catalogue. AC4. Every read these screens call MUST refuse a person without the live grant, a tenant-bound session and a support session, and each has its own pending catalogue row on no release list. Proof: `backend/src/auth/role-grants/operator-release.http.spec.ts`, `apps/portal/src/pages/tenancy-lifecycle/platform/__tests__/OperatorTerms.J032.test.tsx`.
- **FR-009** (BP-SAAS-CATALOG-001): Absence of an approved offer MUST read as "unavailable", never as an invented free or default plan; a UI selection or trial choice while activation is unapproved MUST NOT grant an entitlement.
- **FR-010** (BP-SAAS-SUSPEND-001): Suspending dependent entitlements MUST stop only the mapped operations; retained data, billing dispute, export, safety, reconciliation and authorized recovery remain available as policy requires, and suspending during an initiated provider effect prohibits new effects but permits least-privilege dispute, export, safety and reconciliation paths without deleting history.
- **FR-011** (BP-SAAS-TRIAL-001): A trial MUST be explicitly approved with start, end, entitlement and conversion terms; duplicate or replayed start, prior eligibility, clock skew, cancellation and expiry MUST NOT extend or silently convert it, and notice and data access after expiry follow policy.
- **FR-012** (BP-SAAS-TRIAL-001): No trial duration or free plan may exist without an approved commercial offer; a provider prompt or client plan request alone MUST NOT start or convert a trial.
- **FR-013** (BP-SCHOOL-ARCHIVE-001): Archiving a leaf school MUST block only the specified new operations, preserve historical financial and academic records and necessary recovery, MUST NOT orphan assignments or silently erase data, and updates the school profile and leaf scope atomically (ADR-006 item 8).
- **FR-014** (BP-SCHOOL-CREATE-001): A school MUST be created as one transaction pairing its leaf organization with exactly one school profile in the same tenant under the authorized group root; a failed profile insert leaves no leaf or orphan topology; concurrent or retried requests create exactly one pair; cross-tenant parent attachment, swapped subject and partial owner authorization are refused; the stable `intent_id` plus bound idempotency key let the original actor recover the same operation.
- **FR-015** (BP-SCHOOL-MOVE-001): Moving a leaf school MUST require current source and destination authorization within the permitted tenant topology; a cross-tenant move or source-only grant is refused; history and one-school-per-leaf predicates remain attributable; partial reparenting MUST never be exposed as complete.
- **FR-016** (BP-SCHOOL-RENAME-001): Renaming MUST append a display-name version without changing tenant, group or school identity or any academic/financial reference; duplicate replay returns the same version; a label MUST NOT grant access.
- **FR-017** (BP-STAFF-SCHOOL-TRANSFER-001): Transferring staff between sibling schools MUST require both source and destination authority (source-only or destination-only is refused), yield one attributable transition under concurrency, keep prior assignment history, and `school_id` editing MUST NOT broaden resource access.
- **FR-017c (PROVISIONAL owner lifecycle, J033/J037–J040)**: Only the live recorded owner with fresh TENANT_LIFECYCLE proof may execute or recover these acts. Serialize against owner termination and check database time before writing. Release request keys only for proven pre-write refusals. Rename requires the school pair. Transfer revokes live and scheduled school-issued source grants with a `transferred` event per grant under both ordered school locks, even for a second post; it grants nothing. An owner may add a named group at tenant root with the same intent, proof and audit rules as school creation, never with a school profile. Legacy lifecycle writes refuse and identify the replacement. The portal submits once and reuses the intent and key on a single step-up retry.
- **FR-017a** (BP-STAFF-SCHOOL-TRANSFER-001, PROVISIONAL, ledger BM-074; owner confirms before main): The transfer screen MUST offer the source school's staff as a list read from `GET /api/v1/organization/staff-transfers/candidates`, admitted as the transfer itself is (`staff.school.transfer`: the live recorded owner with its `TENANT_LIFECYCLE` step-up, without a role label). It reads one school of the caller's own tenant and school scope, answers the minimized staff directory fields with at most 100 rows, and a school of another tenant answers like one that does not exist. A support session is refused. `GET /api/v1/staff` is not widened.
- **FR-017b** (owner service and address recovery, J035/J036/J041/J042):
  - AC1: After lifecycle step-up the recorded owner MUST reach service history, cancellation, address and domain controls from the menu. Read the session tenant’s subscription and approved current policy, show the earliest end and retention before final confirmation, require a reason and revalidate on submit. PROVISIONAL: refuse missing or ambiguous current terms; never guess a version.
  - AC2: Reload active claims in tenant-scoped pages, including only the pending public DNS challenge, without asking for identifiers. Unrecorded administrators, other schools or tenants and support sessions MUST have no access. Conflicts disclose no other claimant.
  - AC3: These are single-owner acts, not approvals; confirmation grants no additional authority.
  - AC4: Keep each operation disabled pending release admission, with typed server and portal contracts.
- **FR-018** (BP-TENANT-CANCEL-001): Cancellation of commercial service MUST be distinct from deletion: notice and appeal, effective time, billing and provider stop, retained access and reactivation eligibility follow the approved policy under replay and partial failure; cancelling MUST NOT cascade-delete data and a single flag MUST NOT erase pending recovery or audit.
- **FR-018b** (BP-TENANT-CANCEL-001, PROVISIONAL 2026-12-31): A school's cancellation terms MUST be a versioned row drafted by one platform operator and published by another, each holding the duty by a live platform grant and a fresh step-up; a publish names the version read and is refused when it changed; a version's terms never change and at most one published version is current at any instant. Notice, appeal and reactivation/export window are whole days entered by people (0-365, 0-365, 0-3650 are sanity bounds, never defaults); retained paths come from the closed list. The window is stored as `reactivation_window_days` (PROVISIONAL mapping of the export window). With no published version the owner's review refuses.
- **FR-018c** (BP-TENANT-CANCEL-001, PROVISIONAL 2027-01-01; J136): what a school sees and keeps after it cancels.
  - AC1: The recorded owner's review MUST state a scheduled cancellation: effective time, the policy version that applies, notice, appeal and reactivation times and the retained paths, and that data is kept and data export stays open. With a scheduled cancellation it MUST NOT offer to cancel again.
  - AC2: From the moment a cancellation is scheduled, and after it takes effect, the school's marked data-export handlers MUST NOT be refused by the cancellation boundary or for a lapsed, cancelled or suspended subscription. Their own authentication, permission and release admission still decide. No other handler, and no restriction or suspension boundary, is opened.
  - AC3: Draft, publish and cancel MUST read the live grant and its step-up again inside the writing transaction, after the lock; a refusal writes nothing and leaves the idempotency key free. A retry MUST pass the same live read, never a stored answer.
  - AC4: Only the newest version of a school's terms can be published, and the screen offers no older one. One intent id belongs to one content; the same intent with other content or by another person is refused.
- **FR-019** (BP-TENANT-DELETE-001): Deletion MUST be an identity-verified, resumable, data-class and jurisdiction-specific plan: legal holds and immutable-history exceptions win; Auth, database, storage, search, event, job, cache, device, provider and backup outcomes are inventoried; partial failure resumes idempotently; irreversible omissions are disclosed; hold, provider or backup failure keeps explicit partial outcomes until reconciled.
- **FR-020** (BP-TENANT-DELETE-001): In FIRST_SCHOOL_PORTAL_V1 the operation is not enabled (LB-06-F12): deletion and data return arrive only through a later same-profile increment; until then the fallback is retain-and-restrict.
- **FR-021** (BP-TENANT-DOMAIN-VERIFY-001): A custom-domain ownership claim MUST be verified, bound, rotated or removed only through the exact provider challenge; stale or replayed DNS/provider proof, swapped tenant and conflicting ownership MUST NOT bind a domain; verification grants no tenant access; loss follows an auditable removal and recovery path.
- **FR-021a** (PROVISIONAL 2026-12-31, reopens O-36-3 for dev): the proof is a DNS TXT record `_brightpath-verify.<domain>` equal in full to the outstanding token (7 days), read with a 5 s timeout and two tries; only a public host name is looked up; no request is sent to the domain; missing, unanswered or contradicting records do not verify; a verified domain records proof and switches no traffic.
- **FR-021b** (PROVISIONAL 2026-12-31, ledger BM-340): an unverified domain claim expires 7 days after its request; a school holds at most 5 unexpired unverified claims; platform hosts and their subdomains are refused.
- **FR-022** (BP-TENANT-RESTRICT-001): A tenant MUST be restrictable or suspendable at an explicit effective time and the restriction MUST be liftable at an explicit effective time, as two separately catalogued operator-only transitions each with its own operation id, reason and audit fact (LB-06-F10); nothing is deleted.
- **FR-023** (BP-TENANT-RESTRICT-001): At the boundary new dependent effects stop while configured security, rights, billing-dispute, export, reconciliation and recovery paths remain least-privilege and audited; a suspend during an initiated provider effect prohibits new effects but permits dispute, export, safety and reconciliation.
- **FR-024** (BP-TENANT-SLUG-CLAIM-001): A tenant slug MUST be reserved, confirmed or released in a verified unique namespace independent of tenant access; concurrent identical claims produce one bound owner; expiry and response loss reconcile the same claim; possession of a slug grants no session, tenant or school authority.
- **FR-024a** (ledger BM-340): a slug another organization holds in its own record is taken for reservation and confirmation, claim row or not.
- **FR-025** (BP-SAAS-CATALOG-001): The platform price list, the country-to-region map and the trial terms MUST be versioned data, never constants in code. A published version is immutable: the only write is publication of a new version, with an effective time that is not in the past and is held by no other version of its kind, and its publication audit fact is recorded in the same transaction. A version that has not yet taken effect is superseded, never edited: a later-published version with an earlier effective time replaces it and it never takes effect. Among the versions whose effective time has passed, the latest published one applies. UPDATE, DELETE and TRUNCATE of a published version, a publication fact or an accepted quote MUST be refused. A payload outside the closed shape of its kind MUST NOT be published.
- **FR-026** (BP-SAAS-CATALOG-001): A version MUST be published only by the second operator's approval (FR-031, FR-032), decided server-side before any database access: no role, the backend role included, may execute the publication function by itself; there is no default or permissive authority, and a refused caller writes nothing. The public read of current prices MUST NOT expose who published a version.
- **FR-027** (BP-SAAS-CATALOG-001): A country MUST be priced only through an explicit entry of the effective region map. An unmapped or malformed country, or a period with no effective price list, region map or trial terms, MUST read as unavailable, never as a default region, a free price or an invented term; a database that returns no canonical document MUST be an error.
- **FR-028** (BP-SAAS-CATALOG-001): A quote MUST be exact integer minor-unit arithmetic on a whole, non-negative, bounded count of active students with the period minimum applied, carried as decimal strings with the version ids that produced it, with no float, rounding, currency conversion or proration. No tax rate is assumed: tax stays unspecified until an approved rule exists.
- **FR-029** (BP-SAAS-CATALOG-001): A newly effective version MUST apply only to a billing period that starts at or after its effective time. The public price read, the quote and the acceptance MUST use only approved versions (FR-031) already in force at the transaction time: an unapproved, draft or not yet effective version is never returned, quoted or accepted, and with none the read refuses with SAAS.OFFER.UNAVAILABLE and no default price. A quote accepted earlier keeps its stored amount; nothing stored is rewritten or re-priced. Acceptance MUST recompute the quote from server-derived country, active-student count and billing window, refuse a quote that differs from it or a window that does not end after it starts, and keep one immutable accepted quote per tenant, school and period: an exact replay returns it, and a replay with a different quote, window end or actor is refused.
- **FR-030** (BP-SAAS-CATALOG-001): Every read and write of an accepted quote MUST predicate both the tenant and the school, and a write MUST first prove that the school belongs to the tenant; another tenant or a sibling school reads nothing and writes nothing. School scope comes from the authority decision, never from the requested id. Browser roles have no table or function access to pricing data, and the backend role changes it only through the publication and acceptance functions.
- **FR-031** (BP-SAAS-CATALOG-001): A price-list, region-map or trial-terms version MUST be entered by drafting and then approving it; a draft is not a version, approval publishes it through the publication of FR-025, and only a version carrying an approval fact is approved. The lifecycle is served by validated, documented routes (draft, approve, keyset-paginated list of at most 100, read in force); each write carries an idempotency key and is applied once: an exact replay returns the first result and a reused key with another request or actor is refused. An approved version is never edited, only superseded. An approved version that has not yet taken effect is superseded by approving a correction with an earlier effective time; only a draft made after that approval may do so, and the approver MUST name every scheduled version the approval replaces: an approval that would replace a version the approver did not name, or that names a version it would not replace, is refused with SAAS.OFFER.APPROVAL_CONFLICT, changes nothing and states which versions it would replace. The list marks the replaced version superseded. In a release-restricted runtime every one of these routes MUST be refused until the release catalogue admits it.
- **FR-032** (BP-SAAS-CATALOG-001): Drafting and approving MUST require a live platform-operator grant read from the grant store on every request, never a role label, and the approver MUST differ from the drafter at both the service and the database. The default authority refuses; the write routes require current multi-factor proof. The live grant MUST itself hold the capability of the operation among its stored operations: `saas.catalog.manage` for drafting, listing and reading in force, `saas.catalog.approve` for approving; an operator grant without it is refused with that capability named. No product writer issues either capability yet, so no grant a product route writes is admitted (PROVISIONAL, ledger BM-244: the owner names the writer). The six routes are served by the application and each is catalogued, disabled, under its own requirement id that is pending registration (ledger BM-242), so a release-restricted runtime refuses each.
  - J091 (FR-009, FR-025): For an existing tier and feature, draft against an approved price-list version and publish by a different operator. List drafts and publications by cursor and read by reference. Corrections are new immutable publications with their own effective time and audit evidence; never overwrite legacy rows or grant school access from a catalogue entry.
  - J108 (FR-006, FR-007): Only activation of paid terms for a separately approved school offer creates its plan instance, once per terms record. Bind the school, tenant and approved price version, preserve the entitlement end and end the instance on subscription cancellation. No manual issue, trial default, legacy price inference or repricing.
  - J091 acceptance (PROVISIONAL until the owner registers `platform.plan_entitlements.*`): through the real routes an operator with a live grant and second-factor proof drafts and a second operator publishes; the drafter, a principal with no live grant, a request without the proof and a support session are each refused and write nothing. Both list reads are keyset pages of at most 100 that state `LIVE_KEYSET`.
  - J108 acceptance (PROVISIONAL until the owner registers `owner.billing.contract_read`): the current tenant owner, after step-up, reads only the own tenant's contract; a non-owner of this or another tenant and a support session are refused; with no contract the page states that no plan is in force. A cancellation dated in the future leaves the plan in force until that instant.
  - J108 cancellation authority (PROVISIONAL, BM-287): the database admits a cancellation of a contracted plan from the authority the cancel route itself requires, a live `admin` or `owner` role row (aliases included) of an active profile of the same tenant, tenant-wide or on the contracted school or its group; no separate grant exists. A sibling school's administrator, another tenant, any other role, a non-school actor kind and a support session are refused, and nothing is written. When the contracted school is archived, a live `owner` role row can still cancel; an `admin` cannot.
  - J108 pending payment (PROVISIONAL): operator authority is checked when the terms are issued and approved. A verified payment only fulfils pending terms, so the plan instance is issued even when the activating operator's grant has since ended. The terms, amount, currency, tenant, school and offer state are still checked; a retired offer or refused terms issue nothing; one terms record issues at most one instance.
  - J108 reach (PROVISIONAL): the owner's contract card links to `/settings/billing/standing`, and the owner's menu has an entry for it.
  - J091 feature key (PROVISIONAL): a draft whose feature key is not an active `plan_feature_catalog` key is refused and writes nothing.
  - J111 (FR-025, PROVISIONAL): a platform operator drafts a feature (key, name, description, kind, reason) and a different operator publishes it. Retiring takes a reason and the same two people. Versions are appended, one row per state, never edited or deleted. Only a publication writes `plan_feature_catalog`, so the plan screen offers only published features and, with none, says that platform operators fill the list on the feature catalogue screen. `kind` is stored as the catalogue category; BM-347: a draft may omit base price and currency together. Publication requires both, including for explicit zero. Active priced options only; lock and recheck on plan draft and publication. Retirement never changes accepted terms.
  - J111 authority (PROVISIONAL, as FR-018b cancellation terms): `saas.feature_catalog.draft` and `saas.feature_catalog.publish` each need a signed roster entry naming the duty, a live platform-operator grant and a step-up.
  - J111 AC1: list and menu require the live platform grant and either signed catalogue duty in a roster no older than the recorded one; no earlier write is needed to read. Before reserving or replaying either write, verify current grant, signed duty and purpose elevation. Refused elevation permits the same intent to succeed once.
  - J111 AC2: only the latest feature draft can publish. Refuse missing prices by feature name. Show owners the enabled feature switches of their exact accepted offer, never another school's or the current catalogue (PROVISIONAL: only explicit true switches).
  - J111 AC3 (PROVISIONAL): the plan builder reads only the key, name, price in integer minor units and currency of each published, priced feature. The live recorded owner of the own tenant is admitted by that record; an owner label without it is refused.
  - J111 AC4 (PROVISIONAL): one plan template and one offer hold one currency. Features priced in two are refused at the template, the offer draft, its approval, the activation choices and the acceptance, and the builder shows no total for them. A total in a currency without cents is a whole amount, rounded half up. Prices stored before this rule are USD.
  - J111 AC5: a refusal that wrote nothing releases its request key, so the same request succeeds once after the cause is gone; a stored answer is not replayed when the feature has lost its price.
  - J111 AC6: the owner can read every enabled switch of the accepted offer, 100 at a time.
  - J111 acceptance: publish a feature, choose it in a plan, publish the plan; the drafter cannot publish it; a retired feature is offered no more; a caller without the duty or the step-up writes nothing.
  - J108 known gap: renewal, the legacy entitlement cancel and operator tenant cancellation do not move the plan instance.
- **FR-033** (BP-SAAS-ACTIVATE-001): Billing MUST read only the approved versions in force at the transaction time. A draft, a publication without an approval fact, a newer version not yet in force, or a superseded version never counts; among the approved versions whose effective time has passed, the latest approved one is in force; with none in force the dependent operation is refused with a stable code and no default price, amounts exact with their currency.
- **FR-034** (BP-SAAS-ACTIVATE-001): An offer for a school MUST be drafted by one operator and approved by a different one from the approved versions in force: price, currency, country, billing period and active-student count are server-derived, and the count is every student of the offered school (the leaf organisation of that school profile, ADR-006) with a current enrolment (`enrolled` or the legacy `active`), so a sibling school's learners are never billed to it, an archived sibling included (PROVISIONAL: a learner held on any other organisation is counted for no school); tax code and rate, validity, entitlement end, entitlements and terms reference are stated by the drafter and never defaulted. It is refused when no approved versions are in force, when the school's tenant has more than one live school, when the tenant's currency differs from the price currency or when its country is unmapped; approval is refused when the priced versions are no longer the approved versions in force, when the school is no longer live or is no longer the tenant's only live school, when the tenant's currency or country has changed, or when the draft row differs from what was priced and stated. A price-list offer MUST NOT leave draft by any other path, the catalogue approval (FR-008) included. Activation reads it as any approved offer.

### Global acceptance contract (register cells, `BP-GLOBAL-AC-001`..`013`)

PRODUCT_SPEC section 6 makes each `BP-GLOBAL-AC-0NN` cell of `PRODUCT_REQUIREMENT_REGISTER.csv` binding per requirement: `APPLIES` (A) creates an evidence obligation that this feature MUST discharge for that requirement, and `PENDING` (P) blocks approval and activation of the named profile until a competent decision settles applicability. This file asserts no `N/A`; a bare "where applicable" is not traceability (`BP-GLOBAL-AC-013`). Cells are copied from the register and MUST be re-copied if the register changes through a governed rebind.

| Requirement | Kind | Profile | 001 | 002 | 003 | 004 | 005 | 006 | 007 | 008 | 009 | 010 | 011 | 012 | 013 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `BP-BLUEPRINT-0098-001` | control | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-QUOTA-RESERVATION-001` | atomic | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-REVOCATION-001` | control | `PILOT_TEMPLATE_UNAPPROVED` | P | P | P | P | P | P | A | P | P | A | A | A | A |
| `BP-SAAS-ACTIVATE-001` | atomic | `PILOT_TEMPLATE_UNAPPROVED` | A | A | A | A | P | A | A | A | A | A | A | A | A |
| `BP-SAAS-CATALOG-001` | atomic | `PILOT_TEMPLATE_UNAPPROVED` | A | A | A | A | P | A | A | A | A | A | A | A | A |
| `BP-SAAS-SUSPEND-001` | atomic | `PILOT_TEMPLATE_UNAPPROVED` | A | A | A | A | P | A | A | A | A | A | A | A | A |
| `BP-SAAS-TRIAL-001` | atomic | `PILOT_TEMPLATE_UNAPPROVED` | A | A | A | A | P | A | A | A | A | A | A | A | A |
| `BP-SCHOOL-ARCHIVE-001` | atomic | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-SCHOOL-CREATE-001` | atomic | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-SCHOOL-MOVE-001` | atomic | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-SCHOOL-RENAME-001` | atomic | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-STAFF-SCHOOL-TRANSFER-001` | atomic | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-TENANT-CANCEL-001` | atomic | `PILOT_TEMPLATE_UNAPPROVED` | A | A | A | A | P | P | A | A | A | A | A | A | A |
| `BP-TENANT-DELETE-001` | atomic | `PILOT_TEMPLATE_UNAPPROVED` | A | A | A | A | P | P | A | A | A | A | A | A | A |
| `BP-TENANT-DOMAIN-VERIFY-001` | atomic | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-TENANT-RESTRICT-001` | atomic | `PILOT_TEMPLATE_UNAPPROVED` | A | A | A | A | P | P | A | A | A | A | A | A | A |
| `BP-TENANT-SLUG-CLAIM-001` | atomic | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |

Where each criterion is discharged in this file (the evidence for every A cell is the named section plus its Test Coverage Map anchors; a requirement is not VERIFIED while any of its A cells lacks evidence):

| Criterion | Discharged in |
|---|---|
| `BP-GLOBAL-AC-001` | API Requirements; Acceptance Criteria |
| `BP-GLOBAL-AC-002` | API Requirements (DTO validation, bounds); Security, Privacy & Offline |
| `BP-GLOBAL-AC-003` | Data Ownership & Isolation; Testing Strategy (security row) |
| `BP-GLOBAL-AC-004` | API Requirements (idempotency); Failure Modes & Recovery |
| `BP-GLOBAL-AC-005` | Security, Privacy & Offline (offline boundary); Screen Requirements |
| `BP-GLOBAL-AC-006` | Non-Functional Requirements (localisation); Data Model Requirements |
| `BP-GLOBAL-AC-007` | Security, Privacy & Offline; Compliance & Data Governance |
| `BP-GLOBAL-AC-008` | UX Content, Design System & Accessibility |
| `BP-GLOBAL-AC-009` | UX Content, Design System & Accessibility (localisation); Non-Functional Requirements |
| `BP-GLOBAL-AC-010` | Rollout, Migration & Feature Flags |
| `BP-GLOBAL-AC-011` | Observability & Operations |
| `BP-GLOBAL-AC-012` | Testing Strategy & Quality Gates (mutation proof) |
| `BP-GLOBAL-AC-013` | this table |

PENDING cells (`BP-GLOBAL-AC-001`, `BP-GLOBAL-AC-002`, `BP-GLOBAL-AC-003`, `BP-GLOBAL-AC-004`, `BP-GLOBAL-AC-005`, `BP-GLOBAL-AC-006`, `BP-GLOBAL-AC-007`, `BP-GLOBAL-AC-008`, `BP-GLOBAL-AC-009`, `BP-GLOBAL-AC-010`, `BP-GLOBAL-AC-011`, `BP-GLOBAL-AC-012`) are recorded as an OPEN item in Dependencies, Risks & Open Questions; no profile may activate an atomic requirement of this feature while one of its cells is PENDING, and a control prerequisite with a PENDING cell cannot be cited as satisfied by any dependent row being activated. PENDING never relaxes implementation: every section named above is still built and tested to its strictest reading, so the evidence exists when the cell is settled.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0098-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-QUOTA-RESERVATION-001`, `BP-SCHOOL-ARCHIVE-001`, `BP-SCHOOL-CREATE-001`, `BP-SCHOOL-MOVE-001`, `BP-SCHOOL-RENAME-001`, `BP-STAFF-SCHOOL-TRANSFER-001`, `BP-TENANT-DOMAIN-VERIFY-001`, `BP-TENANT-SLUG-CLAIM-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-REVOCATION-001` | CONTROL_PREREQUISITE / PILOT_TEMPLATE_UNAPPROVED | 007, 010..013 | 001..006, 008..009 |
| `BP-SAAS-ACTIVATE-001`, `BP-SAAS-CATALOG-001`, `BP-SAAS-SUSPEND-001`, `BP-SAAS-TRIAL-001` | ATOMIC_REQUIREMENT / PILOT_TEMPLATE_UNAPPROVED | 001..004, 006..013 | 005 |
| `BP-TENANT-CANCEL-001`, `BP-TENANT-DELETE-001`, `BP-TENANT-RESTRICT-001` | ATOMIC_REQUIREMENT / PILOT_TEMPLATE_UNAPPROVED | 001..004, 007..013 | 005..006 |

---

## Assumptions

- The catalogue binds 17 requirements (38 criteria) to this feature: 10 atomic lifecycle rows, the REVOCATION control, the QUOTA row and the tenancy-acceptance control; the schools-and-topology criteria rest on ADR-006 (accepted).
- FIRST_SCHOOL_PORTAL_V1 enables only BP-TENANT-RESTRICT-001 and BP-SAAS-ACTIVATE-001 from this feature (list A), leaves BP-TENANT-DELETE-001 as a disabled list B candidate, disables CANCEL, CATALOG, SUSPEND and TRIAL (list C), and does not list the school and slug/domain rows. The unlisted and disabled rows are specified here so the full-scope graph stays honest.
- LB-04: one standalone tenant, one group root and one leaf school (standalone: the root is the leaf). School create/move/transfer have no production journey in the first profile; they are proved with two tenants and two sibling leaves in test only.
- LB-06-F05: the agreement ends 2027-04-30 and the entitlement expires 2027-06-30; access ends by restriction, never by SubscriptionGuard 402. Restrict and lift are separate catalogued transitions (LB-06-F10).
- Slug, domain, platform provisioning and deletion code live in `backend/src/platform/`, outside this feature's write set; anchors for those rows are declared as new test files under `backend/src/platform/`.
- Release authority (ADR-007) is not accepted; no lifecycle operation is advertised until its catalogue entry is admitted.

## Edge Cases

- Restriction effective in the future: nothing changes until the boundary; a lift scheduled before the effective time cancels it.
- Restrict and lift requested concurrently: compare-and-set on the restriction state, one winner, the loser receives the recorded state.
- Subscription already past due or platform-suspended: tenant cancel/plan-change is refused, never laundered into a different status (existing `cancelTenantSubscription` rule).
- Plan with a null price: treated as unavailable, not free (current code treats it as free; to be corrected).
- Entitlement expiry reached while data return is pending: access path is the restriction lift, not SubscriptionGuard 402 (LB-06-F05).
- Quota cap NULL or 0: NULL means no cap configured; 0 denies without dividing by zero; a lookup error never widens a cap.
- Slug that matches a reserved word or another tenant's claim: refused with a typed conflict that reveals nothing about the other tenant.
- Domain challenge succeeds after the tenant was restricted: binding allowed only as an audited operation, grants nothing.
- School archived while a staff transfer is pending: transfer refused with a typed reason; history retained.

## Success Criteria

- **SC-001**: Every AC row of the seventeen requirements has a passing anchor in all four implementation tasks (D2-D5).
- **SC-002**: Under a 1,000-run two-instance race for the last quota unit, exactly one reservation succeeds every time.
- **SC-003**: After revocation on one instance, 100 percent of new protected requests on every other instance deny within the durable-generation bound, and 100 percent of queued intents deny before effect.
- **SC-004**: A restriction followed by a lift leaves zero deleted records and the same record counts before and after.
- **SC-005**: No code path creates a subscription, trial or free plan from a client request alone (verified by mutation of the activation guard).
- **SC-006**: Exactly one leaf/profile pair exists after any number of concurrent or retried create requests, and zero orphan leaf organizations after injected failures.

---

## Data Ownership & Isolation

Tenant is the subscription, isolation and network boundary; a group tenant has one root organization; every school is one direct leaf child with exactly one `schools` profile (ADR-006).

| Rule | Requirement |
|------|-------------|
| **Lifecycle authority** | Restrict, lift, activate, suspend, cancel and delete are platform-operator control-plane operations (closed catalogue class, server-derived tenant selection); a tenant administrator may request cancellation only where policy allows, never delete. |
| **School scope** | School operations require the authorized group/tenant owner for create and move (source and destination), the leaf scope for rename and archive, and both school scopes for staff transfer. PROVISIONAL (ledger BM-074; owner confirms before main): the only authority built for create, rename, move, archive, transfer and their reads is the recorded tenant owner, so their release catalogue rows have scope `TENANT`; each still predicates the tenant and the named school. No leaf-scoped principal is admitted. |
| **Read/write scope** | Every tenant/school/resource query predicates `tenant_id` and the applicable leaf `organization_id`; a null organization is never a wildcard. |
| **Cross-tenant** | Foreign tenant or school ids return 404; slug or domain collisions reveal nothing about the other tenant. |
| **Delegation ceiling** | An administrator cannot grant lifecycle capabilities above their own; operators cannot act on school content (LB-06-F09). |
| **Revocation** | Authority is re-read at every protected boundary and at effect time using a durable generation; caches are hints, never authority. |
| **Implementation** | Existing guards remain the single scope layer: `organization-tenant-root.guard.ts`, `organization-init-authz.guard.ts`, `tenant-seat-quota.helper.ts`, `feature-entitlement.guard.ts`, `subscription-cancel.helper.ts`, `SubscriptionGuard`. Prisma bypasses RLS, so these predicates are the application boundary and RLS the independent second layer. |

---

## Key Entities

- **Tenant**: subscription, isolation and network boundary, with a restriction state (`ACTIVE`, `RESTRICTED`, effective times, lift time).
- **Group root / Leaf school / School profile**: ADR-006 topology; stable school identity; versioned display name; archive state.
- **Staff assignment**: effective-dated, history-keeping link of staff to a school.
- **Subscription / Offer / Trial**: approved, versioned terms; collection evidence; entitlements derived from terms only.
- **Quota reservation**: atomic unit hold with outcome proof.
- **Slug claim / Domain claim**: unique namespace reservation; provider challenge binding.
- **Deletion plan**: data-class inventory with hold exceptions, per-store outcomes, tombstone.
- **Authority generation**: durable counter that makes revocation visible to every instance.

---

## API Requirements

Existing routes in scope: `/entitlements/*` (plans, subscription, quota, denial), `/plan-templates`, `/organization/plan/{upgrade,downgrade,cancel}`, `/organization/initialize`, `/organization/schools/:id` (PATCH/PUT), `/organization/transfer-requests/:id/{cancel,decide}`, `/internal/cron/subscription-lifecycle`, `/platform/*` (tenant management). Additions are proposed and not advertised until admitted (ADR-007). DTOs validated, Swagger decorated, lists <= 100, typed error envelope, mutations carry `intent_id` + bound idempotency key with a server `effect_id` (`ZERO_OR_ONE`), throttled.

| Method | Endpoint | Capability | Purpose |
|--------|----------|------------|---------|
| `POST` | `/platform/tenants/:id/restrictions` | operator `tenant.restrict` | Restrict/suspend at an effective time |
| `POST` | `/platform/tenants/:id/restrictions/:rid/lift` | operator `tenant.restrict.lift` | Lift at an effective time |
| `POST` | `/platform/tenants/:id/subscriptions` | operator `saas.activate` | Activate from approved terms; refuses client-sourced activation |
| `POST` | `/platform/tenants/:id/cancellations` | operator / policy | Cancel service (not deletion) |
| `POST` | `/platform/tenants/:id/deletion-plans` (+ `/execute`) | operator `tenant.delete` | Disabled at launch; dry-run first |
| `POST` | `/organization/schools` | group owner | Atomic leaf/profile create |
| `PATCH` | `/organization/schools/:id` | leaf scope | Rename only (appends a `school_name_versions` row; `base_version` required); MUST NOT carry archive, parent, tenant or identity fields (unknown fields rejected) |
| `POST` | `/organization/schools/:id/archive` | leaf scope + `school.archive` | Archive as its own catalogued transition (blocks only the mapped new operations; history and recovery retained); separate from rename so a rename replay can never archive |
| `GET` | `/platform/commercial-offers` and `POST /platform/commercial-offers` (+ `/:id/approve`) | operator `saas.catalog.manage`; approval by a second operator holding `saas.catalog.approve` (approver != author) | Versioned offer catalogue; an unapproved or expired offer is never listed to tenants; `GET /entitlements/offers` (tenant) returns only approved offers for that tenant's country, currency and cohort, or an explicit "unavailable" |
| `POST` | `/platform/tenants/:id/subscriptions/:sid/suspensions` (+ `/:sus_id/lift`) | operator `saas.suspend` | Suspend dependent entitlements at an effective time; stops only mapped operations; retained paths stay |
| `POST` | `/platform/tenants/:id/trials` | operator `saas.trial.start` | Start a trial only from an approved offer's trial terms; duplicate start returns the same trial; no client-initiated trial |
| `POST` | `/platform/tenants/:id/slug-claims/:cid/{confirm,release}` and `/domain-claims/:cid/{verify,rotate,remove}` | tenant owner for the request; operator for conflicting-ownership resolution | Each a separate transition with `intent_id`; verification grants no tenant access |
| `GET` | `/platform/tenants/:id/lifecycle` | operator `tenant.lifecycle.read` | Paged (<= 100) restriction, subscription, trial, cancellation and deletion-plan timeline; control-plane facts only, no school content |
| `POST` | `/organization/schools/:id/move` | source+destination owner | Move within tenant |
| `POST` | `/organization/staff-transfers` | source+destination authority | Transfer staff |
| `POST` | `/platform/tenants/:id/slug-claims` , `/domain-claims` | tenant owner (the `/platform` prefix here is a namespace, not operator authority: the predicate is the caller's own tenant, server-derived, never the path id alone) | Reserve slug / verify domain |

Current gaps to close: `POST /entitlements/subscription` lets a tenant admin/owner subscribe to a plan (with `startTrial`) and `POST /organization/plan/{upgrade,downgrade}` exist as tenant-initiated paths; both MUST stop being able to activate or extend entitlement (see reconciliation 3). Errors: `TENANT_RESTRICTED` 403/503 by class, `OFFER_UNAVAILABLE` 409, `ACTIVATION_EVIDENCE_REQUIRED` 409, `SCHOOL_PAIR_CONFLICT` 409, `QUOTA_EXCEEDED` 403, `SLUG_CONFLICT` 409, `DOMAIN_PROOF_INVALID` 409. Cross-scope: 404.

**Rate-limit contract (SECURITY_SPEC 1.2; applies to every operation above).** Limits are keyed by the verified principal, `tenant_id` and `catalogue_operation_id` (anonymous or pre-principal routes by normalized trusted-proxy IP plus route), never by the caller-controlled `X-BrightPath-Surface` header. Counters are atomic and shared across Vercel instances; a counter-store failure fails closed with `503` and never resets a caller to zero. An exceeded limit answers `429` with `Retry-After` and the shared error envelope, and its body never reveals whether an account, case or resource exists. Numeric values stated in this file are provisional planning values; the enforced numbers are the ones LB-34 calibrates for a school behind one shared NAT and records in the release profile, and a load/abuse test MUST show legitimate catch-up succeeds while one actor cannot exhaust another actor's budget. Each `429` increments a per-operation counter (no identifiers in labels).

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

**Portal (MUI v7), desktop-first**: Platform admin (`/platform/*`): tenant list/detail with lifecycle timeline, restrict/lift dialog (effective time, reason, confirmation by exact literal that stays keyboard-accessible), activation and offer screen, deletion plan dry-run viewer. Organization: School settings (create, rename, archive, move), staff transfer, plan and usage pages.
**Native**: none; lifecycle is a desktop admin workflow.

States: **loading** skeleton; **empty** ("No approved offer is available for this tenant."); **error** typed with next step and preserved input; **offline** ("You are offline; nothing was saved"); **denied** neutral. A restricted tenant sees one clear banner ("Your school is restricted. You can still export your data and contact support") and the retained paths; the UI never says "deleted". Destructive confirmations bind the exact subject and consequence and fresh authority. Accessibility: WCAG 2.2 AA, no colour-only state, focus return after dialogs, text scale 200 percent.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Existing: `tenants` (max_students, max_staff, country, currency), `organizations`, `schools`, `user_roles`, `subscriptions`/`tenant_subscriptions`, `plan_templates`, `tenant_usage`, `transfer_requests`. New or changed (migrations, RLS on; tenant-scoped tables carry `tenant_id`, control-plane tables use a closed catalogue class):
| Table | Key columns | Rules |
|-------|-------------|-------|
| `tenant_restrictions` | id, tenant_id, state, effective_at, lift_at, reason, actor, intent_id | Append-only transitions; compare-and-set current state |
| `commercial_offers` | id, version, country, currency, tax, cohort, approved_by, valid_from, valid_to | Immutable once approved; no default row |
| `tenant_subscription_terms` | tenant_id, offer_id, evidence_ref, state | Created only by activation operation |
| `authority_generations` | tenant_id, generation | Bumped transactionally with revocation |
| `quota_reservations` | id, tenant_id, key, units, state, outcome_ref | Unique reservation; released only with outcome proof |
| `school_name_versions` | school_id, version, display_name | Append-only |
| `tenant_slug_claims`, `tenant_domain_claims` | tenant_id, slug/domain, state, expires_at, proof_ref | Unique namespace constraints |
| `tenant_deletion_plans` | id, tenant_id, data_class, store, outcome, hold_ref | Tombstone to a platform ledger |
Constraints: leaf/profile pairing by database-backed constraints (SCHOOL-SCOPE-AC-002); free-plan default values removed. Migrations expand then contract and are reversible until contract.

---

### Closed catalogue class CONTROL_PLANE: plan_feature_versions

Owner: platform plan catalogue (J111). Scope: the deployment; no tenant, school or learner data. Columns: feature key, version, state, action, name, description, kind, base price, currency, reason, drafter and publisher ids and times, intent id. Written only by `plan_feature_draft` and `plan_feature_publish`; the server role reads it and browser roles have no access.

### Closed catalogue class CONTROL_PLANE: plan_entitlement_drafts

Owner: platform plan catalogue (J091). Scope: the deployment; no tenant, school or learner data. Columns: tier, feature key, on/off, typed limit, approved price-list version, effective instant, reason, drafter id and intent. Writer: `plan_entitlement_draft` only; `plan_entitlement_publish`, run by a different live platform operator, is the only writer of `plan_entitlements` (the backend role has no INSERT, so every publication path goes through it). Readers: the plan-feature routes, behind a live platform grant. Writes need a second-factor proof and support sessions are refused. Grants: PUBLIC, anon and authenticated none, with a restrictive deny policy; service_role SELECT only; update, delete and truncate refused.

## Security, Privacy & Offline

**Threats**: client-driven self-activation or trial extension; invented free plan; cache-preserved authority; cross-instance revocation lag; cascade deletion from cancel; cross-tenant parent attachment; slug or domain squatting and swapped proofs; operator reading school content; overselling quota; partial deletion leaving data behind.

**PII classes**: tenant contact and billing identity (business), staff assignments (employment), deletion inventories (metadata only).

**Audit events**: restrict, lift, activate, suspend, cancel, deletion plan steps and tombstone, school create/rename/move/archive, staff transfer, slug and domain claims, quota reserve/release, revocation generation bumps, denied lifecycle attempts (no payload).

**Offline**: online-only. Lifecycle operations are control-plane and never queued. Revocation must also reach queued offline intent of other features: queued intents re-check authority at replay (see [Feature 39](feature-39-typed-offline.md)).

**Step-up for tenant lifecycle (decided).** Provision, activate, restrict and lift, and every other tenant-lifecycle change, require a purpose-bound step-up (current password plus a fresh TOTP challenge, valid 15 minutes and bound to that one purpose; LB-06-F08, amending OWNER-IDENTITY-001); a missing, stale or wrong-purpose elevation fails closed with no effect. MFA population, factor and recovery rules are those of OWNER-IDENTITY-001 and LB-06-F08 (TOTP only, two enrolled factors, no SMS or email fallback).

---

## Non-Functional Requirements

| Area | Requirement |
|------|-------------|
| Latency | Authority generation check adds under 5 ms p95 per protected request (indexed single-row read, cached with generation validation); lifecycle operations p95 under 1 s. |
| Scale | Tens of tenants and hundreds of schools in the full-scope design; first release one tenant, one school, 1,500 learners, 150 staff. |
| Concurrency | Quota reservation and lifecycle transitions use compare-and-set or serializable transactions; no process-memory correctness dependency (disposable Vercel instances). |
| Availability / RPO / RTO | Lifecycle failures fail closed; platform recovery is the OWNER-OPS-001-TARGETS evidence-gated target only (RTO 4 h / RPO 24 h claimable only while the backup heartbeat is green (<= 26 h since last success), a real-artifact restore receipt on the production topology is <= 35 days old and paper registers run until PITR is live); until that evidence exists no RTO/RPO figure is stated to a school or in release documents; Vercel rollback does not update crons (ADR-002) so cron state is reconciled. |
| Localisation | Currency/country/tax come from the approved offer; dates in the school time zone; no implicit conversion. |
| Accessibility | WCAG 2.2 AA on admin screens; exact-literal confirmations keyboard-operable. |
| Retention | Lifecycle audit facts and deletion tombstones retained per the legal matrix (LB-08); records survive restriction, suspension and cancellation. |

---

## Observability & Operations

- **Metrics** (no tenant or school labels): `tenant_restriction_transition_total{kind}`, `subscription_activation_refused_total{reason}`, `authority_generation_bump_total`, `revocation_denied_total`, `quota_reservation_conflict_total`, `school_pair_conflict_total`, `deletion_plan_partial_total`.
- **Logs/traces**: redacted; no tenant names or contact details; request ids correlate to audit rows.
- **Alerts / SLO**: page on any activation without terms (must be zero), any restriction transition failing midway, any request admitted with an authority generation older than the committed one (revocation lag bound is zero admitted requests after the revocation commit; measured by `revocation_stale_generation_admitted_total`, must stay 0), and deletion plan partial state older than the threshold (recommended default 24 h; OPEN item 5).
- **Authorization denials**: `lifecycle_authz_denied_total{operation, reason_class}` with closed reason classes and no tenant, school or principal id in labels or denial log lines.
- **Audit**: transactional with the transition.
- **Runbooks**: "restrict a tenant for containment", "lift and return data", "activate from approved terms", "revocation lag", "quota stuck reservation", "partial deletion".
- **Support tooling**: operator lifecycle console (control-plane facts only).

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Reconciliation / recovery |
|---------|-----------|------------------------|---------------------------|
| Lost response on activation | intent lookup | Same result on retry | One subscription reconciled by `intent_id` |
| Provider callback late/duplicate/wrong merchant | provider auth + correlation | Ignored or reconciled once | Only prior `effect_id` updated |
| Partial restriction (state written, notice not) | state machine | Restricted, notice pending | Notice retried; restriction stands |
| Revocation during initiated provider effect | effect state | "Outcome unknown, reconciling" | Least-privilege reconciliation; no new effect |
| Instance with stale cache | generation mismatch | Next request denied | Cache refresh; no stale allow |
| Concurrent school create | unique pair constraint | One school | Winner returned |
| Failed profile insert | transaction | Nothing created | Retry |
| Deletion store unreachable | per-store outcome | Plan shows partial | Resume idempotently; disclose omissions |
| Quota response lost | reservation lookup | Same reservation | Release only on outcome proof |
| Restore of an older backup | tombstone replay | Deleted tenants stay deleted | Restore runbook replays tombstones before opening |

---

## Rollout, Migration & Feature Flags

- **Release-profile gating**: proposed-ENABLED candidates (draft, unapproved): BP-TENANT-RESTRICT-001 (restrict and lift), BP-SAAS-ACTIVATE-001; referenced control BP-REVOCATION-001; disabled: CANCEL, CATALOG, SUSPEND, TRIAL, DELETE (list B candidate); school/slug/domain/quota/transfer unlisted. Disabled routes are absent or denied at the server.
- **Migration order**: control-plane tables (offers, restrictions, generations, reservations) -> remove free-plan defaults -> dual-run activation guard in report-only -> switch -> contract. Reversible until the contract step; the pairing constraints land after the preflight (null scope, cross-tenant pairs, group-root pairs, duplicates) is clean.
- **Data import**: none; the first tenant is provisioned by the operator (BP-TENANT-PROVISION-001).
- **Flag / kill switch**: per-operation catalogue state; tenant restriction is itself the containment lever; the pre-guard API stays paused until the release guard deploys (LB-31 interim containment).
- **Rollback**: re-admit the previous manifest; restrictions can be lifted; deletion has no rollback, hence dry-run first and disabled at launch.
- **Dates**: agreement end 2027-04-30; entitlement expiry 2027-06-30 (shifts with go-live per LB-06-F05).

---

## Dependencies, Risks & Open Questions

**Upstream**: ADR-006 migration preflight, OWNER-COMMERCIAL-001 written terms, LB-04 topology, ADR-007. **Downstream**: [Feature 37](feature-37-tenant-isolation.md) (scope reads), [Feature 33](feature-33-security-operations.md), [Feature 38](feature-38-transport.md) (school scope), [Feature 39](feature-39-typed-offline.md) (revocation of queued intent).

| Risk | Mitigation |
|------|-----------|
| Tenant admin can self-subscribe or start a trial today | Remove client-sourced activation; mutation test on the guard |
| Null-priced plan treated as free | Replace with "unavailable"; migration removes defaults |
| Restore resurrects deleted tenants | Tombstone ledger replayed before open (LB-06-F12) |
| SubscriptionGuard 402 locks out data return | Exit by restriction + lift, entitlement expiry after the exit term |
| Lifecycle ops used for content access | Operator denied content (Feature 37 suite) |

**Open questions**
1. Written commercial terms, notice/appeal periods and reactivation eligibility. Owner: owner/counsel via OWNER-COMMERCIAL-001 and LB-08; before activation.
2. Deletion plan data-class matrix and backup age-out. Owner: counsel via LB-08; due before the F12 increment (by S3+28, latest 2027-03-01).
3. Slug and domain claim providers and reserved-word list. Owner: LB-29 (domain/DNS) and technical owner; staging.
4. The platform module that owns slug/domain/deletion code is outside the write set; confirm or widen. Owner: graph owner.
5. Alert thresholds for lifecycle partial states (recommended defaults: deletion-plan partial 24 h, restriction notice pending 1 h, quota reservation without outcome 24 h). Owner: OWNER-OPS-001 on-call owner; due before release-ready.
6. Second-person approval of commercial offers (recommended default: author and approver must differ; with a solo operator, the written OWNER-COMMERCIAL-001 terms are the approval record and the offer row cites them). Owner: owner via OWNER-COMMERCIAL-001; due before activation.

**Coverage boundaries.** (a) BP-BLUEPRINT-0155-R02-AC-001 lists session-level conditions (stolen handle, fixation, clock expiry) whose mechanics are exercised in the BFF session suites of [Feature 34](feature-34-session-custody.md) (ADR-005 AUTH-WEB-AC-009, BP-IDENTITY-SESSION-AC-001); the anchors here prove the tenancy side of the same criterion: whatever way the session was obtained, a stale instance, an expired clock window, an offline replay or a narrowed relationship denies newly unauthorized work at the entitlement and subscription boundary and the required recovery identity survives. (b) The offline-replay conditions of BP-REVOCATION-001 apply when an offline queue exists; FIRST_SCHOOL_PORTAL_V1 is online-only, so they are proved here against the server replay boundary only and by [Feature 39](feature-39-typed-offline.md) on the device.

**Global acceptance applicability (OWNER-ONLY, STRUCT-GLOBAL-AC-PENDING; the disposition rule below is decided and binding, the cell values are owner and independent-review acts):** the register holds PENDING cells for `BP-GLOBAL-AC-001`, `BP-GLOBAL-AC-002`, `BP-GLOBAL-AC-003`, `BP-GLOBAL-AC-004`, `BP-GLOBAL-AC-005`, `BP-GLOBAL-AC-006`, `BP-GLOBAL-AC-007`, `BP-GLOBAL-AC-008`, `BP-GLOBAL-AC-009`, `BP-GLOBAL-AC-010`, `BP-GLOBAL-AC-011`, `BP-GLOBAL-AC-012` on this feature's requirements (see Requirements, Global acceptance contract). Owner: product owner with the competent reviewer per PRODUCT_SPEC section 6. Recommended default: activate no atomic requirement of this feature, and cite no control prerequisite of it as satisfied for a dependent row, until each cell is APPLIES (with evidence) or `N/A:<decision-receipt-ref>`; never infer N/A from a feature being disabled. Due: before any profile proposes enabling a requirement of this feature.

**Graph write scope (DECIDED 2026-10-09: STRUCT-CATALOGUE-REBIND for the shared schema, migration, OpenAPI, client-projection and reference-document paths; STRUCT-MODULE-PATH-WIDEN for the exact module and test paths named here; both executed as governed GRAPH-TASKS edits, not by this file, and not yet landed):** `graph_scope_policy.py` admits a product change only when its path is in the task's exact `write_paths` ("proposal exceeds current graph-declared scope"), and those lists name existing files only. Outside them today: `backend/src/platform/platform-tenant-deletion-plan.service.spec.ts` (D3), `backend/src/platform/platform-tenant-domain.service.spec.ts` (D3), `backend/src/platform/platform-tenant-slug.service.spec.ts` (D3); every new implementation file named under Code Quality & Consistency that is not in a write path; and the `supabase/migrations/<timestamp>_*.sql` files the Data Model Requirements need (no D3 task of any feature declares a migration path). `new_paths` in `features/anchors/BPA-TENANCY-LIFECYCLE.json` satisfies `check_specs.py` but does not widen graph scope. Owner: graph owner. Recommended default: a governed GRAPH-TASKS rebind adds each exact path to the owning D2-D5 task before that task starts; until then the task cannot be marked IMPLEMENTED, and no criterion may be satisfied by putting its logic or test into an unrelated existing file. Due: before PRODUCT-D2-BPA-TENANCY-LIFECYCLE starts.

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-MODULE-PATH-WIDEN** (DECIDED). Per-feature module and test paths outside the declared write sets (PATH-GAP items and 'amend graph write paths' questions): audit, academic, gdpr, hr, mentorship, platform, security/maintenance, attendance pages, sync, scripts/, .github/workflows, vercel.json, portal and Flutter test files. How are they admitted? **Decided value:** Same mechanism as STRUCT-CATALOGUE-REBIND but a separate, per-feature GRAPH-TASKS edit; it is NOT covered by the four-glob rebind and must not be reported as done. Each exact path is added to the owning D2-D5 task before that task starts. Defaults per feature where the spec offers an in-boundary alternative: 02 delivers assessment persistence under feature 01's footprint; 35 keeps manifests and bindings as signed content-addressed files (no table); 37 keeps principal/ anchors as shared-contract proof and records BP-BLUEPRINT-0249-R03, 0274-R04 and 0511-REPORT as unverified at module level; 45 hosts mentorship under backend/src/alumni/** until widened; 75 and 85 deliver pure policy and observe-only admission first; 77 wraps the academic/research-projects prototype through the university facade instead of widening into academic/. Paths to add: 01 backend/src/attendance/** and portal attendance pages; 04 lead route and reviewer screens; 07 clinical-* files and backend/src/sync/* (removal of clinic_visits from ALLOWED_SYNC_TABLES stays a feature 57 obligation); 15 backend/src/audit/** and storage modules; 17 backend/src/hr/** and pages/staff; 24 backend/src/academic/** and backend/src/gdpr/**; 33 backend/src/security/** and backend/src/maintenance/**; 36 platform slug/domain/deletion modules; 46 apps/portal/src/pages/alumni/ operator page; 49, 50, 51, 52, 53, 54, 55, 56 the named portal *.test.tsx and one Flutter widget test path per touched screen; 73 portal OAuth/Bearer files; 76 webhook processor, integrations-webhooks controller/service/DTO and the platform probe/SSRF guard; 78 settings/security/platform audit-read code; 80 scripts/, .github/workflows/, vercel.json and Flutter tests (workflow edits keep the protected-path rules).
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-08-RETENTION** (DECIDED-PENDING-EVIDENCE). Retention and legal-hold periods across 40+ specs (audit facts, operational logs, files, messages, tickets, membership history, reading history, visitor/round/incident evidence, archived tenants, events, receipts, job rows, error reports, signals, outbox payloads, consumed-invitation hashes). **Decided value:** Counsel sets every period in the LB-08 matrix; no retention period is defaulted in code (convention 14) and nothing is collected for real before the matrix exists. Provisional planning targets handed to counsel as the brief: platform audit facts and denial facts referencing restricted domains never shorter than the longest case retention the matrix sets (feature 10); visitor entries and round observations 12 months, incident evidence per matrix with legal hold (feature 33); non-financial provider receipts 13 months, financial receipts kept with the financial record they settle (feature 55); job rows 30 days completed and 90 days failed/blocked/cancelled with payloads nulled at completion (feature 95); backend error reports at most 30 days (LB-26, feature 83); event feed: no promised horizon, full resync beyond the watermark (feature 26); tertiary signal/evidence per feature 85 NFR; archived-tenant deletion after confirmed data return within counsel's period, with backup age-out shorter than the deletion promise or purge-on-request (LB-06-F12, LB-08-RIGHTS-INCIDENT). Every implementation reads the period from a versioned policy row and refuses to purge or to promise retention when the row is absent. Evidence that changes it: counsel's signed matrix (draft 2026-11-13, final 2026-11-27).
- **OPS-ALERTING-THRESHOLDS** (DECIDED-PENDING-EVIDENCE). Alert thresholds and on-call routes introduced by specs (README item 'alert thresholds under OPS-ALERTING-001'): 03, 05, 09, 16, 23, 28, 29, 33, 36, 38, 55, 56, 63, 64, 66, 68, 73, 78, 82, 83, 86, 91, 93, 95, 96. **Decided value:** Adopt each spec's stated recommended default as the provisional threshold, routed through the OPS-ALERTING-001 stack (Checkly plus Pushover default, Better Stack fallback) to the solo on-call owner. Invariant breaches page at a threshold of one and are never tuned away: publication without consent read or public projection without PUBLISHED record (03), double open loan for one copy (23), any job_effect_duplicate_total increment (95), any admission without a capability owner or impersonation row without expires_at (82), any committed audit-write failure (03). Age/ratio alerts start at the spec defaults (for example 09: 1 h/24 h indeterminate, 10 min outbox, 2 school days untriaged; 56: provider-effect indeterminate ticket 15 min, page 4 h, payment-class 1 h; 95: pending > 10 min, 3 lease losses in 1 h, lag > 2x interval; 96: accept failures > 5 per invitation per hour or 3x trailing rate; 82: cross-scope denials > 5x trailing 7-day hourly mean, minimum 20/h; 28: > 20 denials per class in 15 min or 3x median after a generation change; 38: open uncertain handover 10 min; 63: stale cue 5 school days; 91: conflicted component 10 school days as a rule value). Evidence that changes it: alert volume and false-positive rate over staging and the 28-day observation window (only age/ratio thresholds may move; invariant pages stay at one).
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-36-3** (DECIDED). Slug and domain claim providers and reserved-word list. **Decided value:** Domain per LB-29 (app.<domain>, mail.<domain>); slugs are platform-assigned from a reviewed reserved-word list (platform, auth, api, admin, www, mail, app, support, status, billing and country/system words) maintained as PLATFORM_CATALOGUE data; no tenant-chosen custom domains in release 1.
- **O-36-6** (DECIDED). Second-person approval of commercial offers. **Decided value:** Author and approver must differ; with a solo operator, the written OWNER-COMMERCIAL-001 terms are the approval record and the offer row cites them.
- **O-36-1** (DECIDED-PENDING-EVIDENCE). Written commercial terms, notice/appeal periods and reactivation eligibility. **Decided value:** Release 1 runs on the manual no-charge controlled-release agreement (end 2027-04-30, entitlement expiry 2027-06-30, exit by restrict and lift); notice and appeal periods are set by counsel in the agreement. Signing the agreement is an owner act. Evidence that changes it: the counsel-drafted agreement.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

**Canonical gates every task of this feature must pass (identical for all features):**
- Backend: `docker info` first (a dead daemon gives a false green), then `node scripts/canonical-backend-verification.mjs run`, and immediately before reporting `... check`; coverage floor 99/99/99/81 (lines/statements/functions/branches).
- Local CI mirror: `bash scripts/ci-local-gates.sh` (tsc is a gate because ts-jest is transpile-only; semgrep ratchet gate 8 may never exceed `.semgrep-baseline`; god-file caps; `openapi-freshness`; gate [41] requires every gate to be cited by a spec clause).
- Portal: `pnpm --filter @brightpath/portal test` (Vitest) and Playwright for browser journeys; Flutter: `FLUTTER_SUPPRESS_ANALYTICS=true flutter test` in `apps/flutter` plus `integration_test` device cases on the named low-end Android phone.
- Mutation proof (INV-VERIFY): for each enforcement boundary revert it, watch the focused anchor fail, restore it, watch it pass; the proof is recorded through the registered check, with full logs kept.
- Every anchor in the Test Coverage Map is written RED first; no anchor is renamed; a test that always passes (assertion-free) fails the assertion-free ratchet.

**Feature-specific pyramid**
- Unit: restriction state machine (restrict/lift edges), offer eligibility evaluator, activation guard, quota arithmetic, authority generation compare.
- Integration (real PostgreSQL): serializable last-unit race across two connections, pair constraints, tombstone replay on restore, RLS under real roles, two tenants and two sibling leaves.
- Contract: OpenAPI/TS/Dart projections for lifecycle DTOs; error codes registered.
- End-to-end (Playwright, portal): operator restricts then lifts; school rename/archive; restricted-tenant banner and retained paths.
- Security: self-activation attempts, trial extension, cross-tenant parent attachment, swapped proofs, stale-cache instance, operator-vs-content.
- Load: 150 staff sign-in wave while a restriction toggles; 200-way quota race.
- Mutation targets: activation guard, restriction boundary, generation check, pair transaction, quota CAS, tombstone replay.

---

## DevSecOps & Supply Chain

**Baseline for every feature:** backend Prisma runs as `service_role` and bypasses RLS, so every tenant/school/resource-scoped query carries explicit predicates (RLS is the independent second layer). Semgrep rules live in `.claude/semgrep/brightpath-invariants.yml`; new invariant checks are added there, not as one-off scripts. No secret appears in code, fixtures, logs or receipts; keys rotate through the secret store. A new dependency needs a licence check (`scripts/check-production-licenses.mjs`), a frozen lockfile, an SBOM entry (once feature 80, BPB-SECURITY-KEYS-SUPPLY-CHAIN, delivers the SBOM generator; none exists in `scripts/` or `.github/workflows/` today, only `scripts/check-production-licenses.mjs`) and a CVE policy decision. No Edge Function is deployed in the first profile (J-C16). Service roles are least privilege.

**STRIDE:** Spoofing - operator identity from the session, domain proofs bound to tenant; Tampering - append-only transitions and terms; Repudiation - audited transitions with actor and intent; Information disclosure - 404 on foreign scope, no slug/domain existence oracle; Denial of service - lifecycle operations are rate limited and CAS-protected; Elevation - client requests cannot activate, labels grant nothing.
**ASVS/API Top 10:** API1/API5 (object- and function-level authz), API6 (sensitive business flows: activation, deletion), API7 (SSRF: domain verification must not fetch caller-supplied URLs outside the allowlist; reuse `common/ssrf-guard`).
**SAST/semgrep:** rules for unscoped queries and for any write to subscription terms outside the activation operation; existing ratchet holds.
**Secrets:** provider keys for domain/billing in the secret store. **Dependencies:** none new.

---

## Code Quality & Consistency

**Baseline for every feature:** controller -> service -> helper layering; class-validator DTOs on every endpoint; typed error envelope with registered error codes; god-file caps (backend `*.service.ts` <= 200 lines, `*.controller.ts` <= 150, portal src <= 300, Flutter lib <= 200; specs exempt) met by extracting `-helper.ts`/`-guard.ts` files; generated files (`apps/portal/src/integrations/supabase/types.ts`, `client.ts`, `supabase/config.toml`, OpenAPI clients) are never hand-edited; all schema changes through `supabase/migrations/YYYYMMDDHHMMSS_description.sql` with RLS enabled.

**Reuse (name them):** `subscription-cancel.helper.ts` and `organization-plan-cancel.helper.ts` (shared allowlist), `entitlements-failclosed.helper.ts`, `tenant-seat-quota.helper.ts`, `organization-tenant-root.guard.ts`, `organization-init-authz.guard.ts`, `principal-transfer-transition.helper.ts`, `common/provisioning-saga.helper.ts`, `common/natural-key-lock.helper.ts`, `common/ssrf-guard.ts`. The institution module in the write set is unrelated academic code and is left untouched. Services stay under 200 lines by extracting helpers; error codes are registered; the two cancel routes keep one allowlist so they cannot drift apart.

---

## UX Content, Design System & Accessibility

- **Design system:** MUI v7 dialogs, steppers and alerts; status chips with icon + text; confirmation by exact literal remains keyboard-accessible.
- **Navigation:** Platform admin under `/platform/*` for operators only; school settings under the organization area; items absent unless the capability is held.
- **Microcopy:** "Restricted from 16 Oct 09:00. Your data is kept. You can still export it and contact support." / "No approved offer is available for this school. Contact BrightPath." / "This change cannot be undone. Type the school name to confirm." Never "Deleted" for cancellation or restriction.
- **Localisation/RTL:** strings externalised; currency, tax and country from the offer; English first.
- **Low-bandwidth:** lifecycle pages are small; no polling storms (single status endpoint).
- **WCAG 2.2 AA:** keyboard-complete dialogs, focus return, 4.5:1 contrast, screen-reader names for timeline entries; axe in Playwright.

---

## Compliance & Data Governance

- **Data classes:** tenant business identity, billing and commercial terms, staff assignment history, deletion inventories.
- **Minimisation:** deletion inventories hold counts and store names, not content; operator sees control-plane facts only.
- **Lawful basis/consent:** controller/processor terms per the written agreement and LB-08 matrix (open); notices for restriction and cancellation per agreement.
- **Retention/deletion:** restriction and cancellation never delete; deletion is data-class and jurisdiction specific with holds first; backup age-out per counsel; tombstones retained.
- **Subject access/export:** school-administrator export arrives with the F12 increment; until then retain-and-restrict (LB-06-F12).
- **Cross-border:** hosting per LB-28; deletion plan lists providers and backups as stores.
- **Audit trail:** every lifecycle transition and denial is an audit fact.

---

## Documentation & Support

**Baseline for every feature:** Swagger decorators on every endpoint and `backend/openapi.json` regenerated with `npm run swagger:export` (CI gate `openapi-freshness`); the living reference documents named under "Reference updates" are changed in the same pull request; the owner-facing runbook entries listed in Observability & Operations exist before the feature is marked done.

Swagger for lifecycle routes; operator runbooks ("restrict/lift", "activate from approved terms", "partial deletion", "revocation lag"); school administrator guide ("what restriction means"); agreement-facing summary of exit terms (agreement end, entitlement expiry, data return); release note "plans, trials, cancellation and self-service deletion are not enabled in this release"; update `docs/architecture/MULTI_TENANCY.md` and ADR-006 references.

---

## Blueprint Reconciliation

BLUEPRINT.md spans: section 3 (3.1 tenant and leaf-school topology, 3.4 atomic provisioning, 3.5 organization changes and transfers, 3.6 entitlement and quota, 3.7 tenant lifecycle, 3.9 session, cache and revocation behavior, 3.10 required conformance evidence; lines 636-834) and section 17.2. Candidates (all `ACCEPTED`): BP-CAND-0040, 0085, 0086, 0087, 0090, 0091, 0092, 0093, 0096, 0097, 0098, 0106, 0130, 0139, 0155, 0266, 0468.

| # | BLUEPRINT.md says | PRODUCT_SPEC / decision / profile / code says | Resolution |
|---|-------------------|----------------------------------------------|------------|
| 1 | Each lifecycle transition names recovery; restrict/suspend (3.7) | LB-06-F10: restrict and lift are two separately catalogued operator-only transitions; wording amended on BP-TENANT-RESTRICT-001 | **Resolved**: spec follows F10 (no new row) |
| 2 | Suspend, cancel, delete are distinct | LB-06-F05: no suspend or cancel row enabled; access ends by restriction; entitlement expiry 2027-06-30 | **Resolved**: rows specified, disabled in the profile |
| 3 | No free plan, trial or feature activation without an approved offer; client request cannot activate | Code: `POST /entitlements/subscription` (admin/owner, `startTrial`) and `/organization/plan/{upgrade,downgrade}`; `OrganizationPlanWriteService` treats a null-priced plan as free and "upserts the subscription onto the new (free) plan" | **Resolved by requirement**: these paths must stop activating; existing paywall cases are the base; OWNER-COMMERCIAL-001 supplies the written-terms model |
| 4 | Plan/price/tax/eligibility offers are versioned (BP-SAAS-CATALOG) | Profile: no public plan, price, free tier or trial; one written agreement | **Resolved**: catalogue and trial specified but disabled; activation uses written terms only |
| 5 | Deletion is identity-verified, resumable, data-class specific | LB-06-F12 + J-C09: no enabled deletion/return at launch; later same-profile increment by S3+28, latest 2027-03-01; export bytes inline preferred | **Resolved**: specified, disabled; fallback retain-and-restrict; **OPEN**: counsel matrix (LB-08) and increment date |
| 6 | Group root is administrative, not a school (3.1) | ADR-006 accepted; standalone tenant root is the leaf; Edge group path retired | **Resolved**: ADR-006 governs |
| 7 | Revocation reaches queued offline intent (3.9) | Profile is online-only (LB-18) | **Resolved**: rule specified; applies when offline exists |
| 8 | Domain and slug claims verified through provider challenge | Slug allocated by an RPC in `/organization/initialize`; domain code absent; hosting/domain decisions LB-28/LB-29 | **OPEN**: LB-29 (domain/DNS) and provider choice; code lives outside the write set |
| 9 | `SubscriptionGuard` answers 402 on all authenticated tenant routes | A lapsed term would lock out data return | **Resolved** by F05: entitlement expiry set after the exit term; restriction/lift is the control |
| 10 | Quota reservation atomic across instances | Code: `EntitlementsQuotaService` fails open when `max_students` is NULL; fences exist for student/staff creation | **Resolved**: NULL means no cap configured by design; reservation made atomic |
| 11 | Tenant acceptance includes adverse topology (0098) | Only one real school in production | **Resolved**: two tenants + two sibling leaves in test (`BP-AUTHORITY-AC-002`) |
| 12 | Commercial terms and cancellation policy | No written terms exist | **OPEN**: OWNER-COMMERCIAL-001 and LB-08 |

---

## Acceptance Criteria (Gherkin)

### US-36.1 — Revocation takes effect at the next protected boundary

#### Scenario: BP-AUTHORITY-AC-001 — each mutable authority condition changed before, between and after an effect
*Requirement BP-REVOCATION-001; PRODUCT_SPEC criterion BP-AUTHORITY-AC-001.*  
*   **Given** an effect that depends on a role, assignment, relationship, subscription, MFA elevation or school scope
*   **When** each condition is changed before a request, between reservation and effect, after an external effect begins and before reconciliation
*   **Then** no new unauthorized effect occurs
*   **And** an already initiated outcome stays visibly indeterminate until reconciled
*   **And** the least-privileged authorized actor can contain, correct and reconcile it
*   **And** required rights and safety access are not stranded and a revoked principal cannot use those exceptional paths

#### Scenario: BP-BLUEPRINT-0091-R03-AC-001 — suspend during an initiated provider effect keeps least-privilege paths
*Requirement BP-REVOCATION-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0091-R03-AC-001.*  
*   **Given** a provider effect already initiated
*   **When** the tenant is suspended
*   **Then** new effects are prohibited and dispute, export, safety and reconciliation paths work without deleting history

#### Scenario: BP-BLUEPRINT-0096-R01-AC-001 — revoke on instance A; instance B denies new work via durable generation
*Requirement BP-REVOCATION-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0096-R01-AC-001.*  
*   **Given** instance B holds a positive authority cache
*   **When** authority is revoked on instance A and B receives its next protected request
*   **Then** B denies the new work using the durable authority generation

#### Scenario: BP-BLUEPRINT-0097-R01-AC-001 — revoke after capability issue or provider initiation: deny renewal, retain reconciliation
*Requirement BP-REVOCATION-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0097-R01-AC-001.*  
*   **Given** a capability already issued or a provider action already initiated
*   **When** authority is revoked
*   **Then** renewal and new work are denied, the proxy next-boundary cutoff applies where selected and authorized prior-effect reconciliation is retained

#### Scenario: BP-BLUEPRINT-0139-R01-AC-001 — revoke between queueing and initiation denies; after initiation preserves reconciliation
*Requirement BP-REVOCATION-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0139-R01-AC-001.*  
*   **Given** an operation queued but not yet initiated and another already initiated
*   **When** authority is revoked
*   **Then** the queued operation is denied before effect
*   **And** the initiated one keeps least-privilege reconciliation until a conclusive state

#### Scenario: BP-BLUEPRINT-0155-R02-AC-001 — stolen handle, fixation, clock expiry, stale instance, offline replay and narrowing are denied
*Requirement BP-REVOCATION-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0155-R02-AC-001.*  
*   **Given** a session in each adverse condition: stolen handle, fixation, clock expiry, stale instance, offline replay and relationship narrowing
*   **When** an action is attempted in each
*   **Then** newly unauthorized action is denied in each case while required recovery identity is preserved

#### Scenario: BP-BLUEPRINT-0266-R01-AC-001 — revoking profile, subscription and role after initiation denies new payments, allows reconciliation
*Requirement BP-REVOCATION-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0266-R01-AC-001.*  
*   **Given** a payment already initiated
*   **When** the profile, subscription and role are revoked
*   **Then** new payments are denied and a minimally scoped service can reconcile, contain or correct the existing effect

---

### US-36.2 — Activate a subscription only from approved terms and conclusive evidence

#### Scenario: BP-SAAS-ACTIVATE-AC-001 — client request, invoice or provider acceptance alone cannot activate; replay reconciles one subscription
*Requirement BP-SAAS-ACTIVATE-001; PRODUCT_SPEC criterion BP-SAAS-ACTIVATE-AC-001.*  
*   **Given** a plan request, an invoice and a provider acceptance
*   **When** each alone is presented
*   **And** a replay, late callback, wrong-merchant or wrong-tenant callback and a lost response occur
*   **Then** none activates a subscription by itself
*   **And** exactly one subscription is reconciled

#### Scenario: BP-BLUEPRINT-0086-R03-AC-001 — no approved offer: no free plan, trial duration or feature activation (activate)
*Requirement BP-SAAS-ACTIVATE-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0086-R03-AC-001.*  
*   **Given** a tenant provisioned with no approved commercial offer
*   **When** activation is requested with a manipulated offer
*   **Then** no free plan, trial duration or feature activation exists and the manipulated offer does not become terms

#### Scenario: BP-BLUEPRINT-0106-R01-AC-001 — client plan request and provider prompt alone cannot activate a subscription
*Requirement BP-SAAS-ACTIVATE-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0106-R01-AC-001.*  
*   **Given** a client plan request and a provider prompt
*   **When** activation is evaluated
*   **Then** only approved terms and any required conclusive collection evidence activate a subscription

#### Scenario: BP-BLUEPRINT-0468-R03-AC-001 — selecting a plan or trial in the UI grants no entitlement while unapproved (activate)
*Requirement BP-SAAS-ACTIVATE-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0468-R03-AC-001.*  
*   **Given** a plan or trial selected in the UI while activation is unapproved
*   **When** an operation entitlement is checked
*   **Then** neither the pending selection nor the plan text grants an entitlement

#### Scenario: BP-SAAS-CATALOG-AC-001 — stale, wrong-country, expired or manipulated offers never become terms; absence is unavailable
*Requirement BP-SAAS-CATALOG-001; PRODUCT_SPEC criterion BP-SAAS-CATALOG-AC-001.*  
*   **Given** stale, wrong-country, wrong-currency, wrong-cohort, expired, unapproved and manipulated offers, and a tenant with none
*   **When** each is presented as subscription terms
*   **Then** none becomes subscription terms
*   **And** absence reads as unavailable and no free or default plan is invented

#### Scenario: BP-BLUEPRINT-0086-R01-AC-001 — no approved offer: no free plan, trial duration or feature activation (catalogue)
*Requirement BP-SAAS-CATALOG-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0086-R01-AC-001.*  
*   **Given** a tenant provisioned with no approved commercial offer
*   **When** the catalogue is read with a manipulated offer
*   **Then** no free plan, trial duration or feature activation exists and the manipulated offer does not become terms

#### Scenario: BP-BLUEPRINT-0468-R01-AC-001 — selecting a plan or trial in the UI grants no entitlement while unapproved (catalogue)
*Requirement BP-SAAS-CATALOG-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0468-R01-AC-001.*  
*   **Given** a plan or trial selected in the UI while activation is unapproved
*   **When** an operation entitlement is checked
*   **Then** neither the pending selection nor the plan text grants an entitlement

#### Scenario: BP-SAAS-TRIAL-AC-001 — duplicate start, eligibility, skew, cancellation and expiry cannot extend or silently convert a trial
*Requirement BP-SAAS-TRIAL-001; PRODUCT_SPEC criterion BP-SAAS-TRIAL-AC-001.*  
*   **Given** a trial with approved start, end and conversion terms
*   **When** a duplicate or replayed start, a prior-eligibility start, clock skew, cancellation and expiry occur
*   **Then** the trial is never extended or silently converted and notice and data access after expiry follow policy

#### Scenario: BP-BLUEPRINT-0086-R02-AC-001 — no approved offer: no free plan, trial duration or feature activation (trial)
*Requirement BP-SAAS-TRIAL-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0086-R02-AC-001.*  
*   **Given** a tenant provisioned with no approved commercial offer
*   **When** a trial is requested with a manipulated offer
*   **Then** no free plan, trial duration or feature activation exists and the manipulated offer does not become terms

#### Scenario: BP-BLUEPRINT-0106-R02-AC-001 — client plan request and provider prompt cannot start or convert a trial
*Requirement BP-SAAS-TRIAL-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0106-R02-AC-001.*  
*   **Given** a client plan request and a provider prompt
*   **When** trial start or conversion is evaluated
*   **Then** only approved terms and any required conclusive collection evidence activate a subscription

#### Scenario: BP-BLUEPRINT-0468-R02-AC-001 — selecting a plan or trial in the UI grants no entitlement while unapproved (trial)
*Requirement BP-SAAS-TRIAL-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0468-R02-AC-001.*  
*   **Given** a plan or trial selected in the UI while activation is unapproved
*   **When** an operation entitlement is checked
*   **Then** neither the pending selection nor the plan text grants an entitlement

---

### US-36.3 — Restrict, suspend, cancel and delete without confusing them

#### Scenario: BP-SAAS-SUSPEND-AC-001 — suspension stops only mapped operations; retained paths stay available
*Requirement BP-SAAS-SUSPEND-001; PRODUCT_SPEC criterion BP-SAAS-SUSPEND-AC-001.*  
*   **Given** a subscription suspended with mapped dependent entitlements
*   **When** mapped and unmapped operations and the retained paths are invoked
*   **Then** only mapped operations stop; retained data, billing dispute and export, safety, reconciliation and authorized recovery remain available as policy requires

#### Scenario: BP-BLUEPRINT-0091-R01-AC-001 — suspend during an initiated provider effect (suspend)
*Requirement BP-SAAS-SUSPEND-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0091-R01-AC-001.*  
*   **Given** a provider effect already initiated
*   **When** the subscription is suspended
*   **Then** new effects are prohibited and least-privilege dispute, export, safety and reconciliation paths work without deleting history

#### Scenario: BP-TENANT-CANCEL-AC-001 — notice, effective time, provider stop, retained access and reactivation match policy under replay
*Requirement BP-TENANT-CANCEL-001; PRODUCT_SPEC criterion BP-TENANT-CANCEL-AC-001.*  
*   **Given** an active subscription and the approved cancellation policy
*   **When** cancellation is requested, replayed and partially fails
*   **Then** notice and appeal, effective time, billing and provider stop, retained access and reactivation eligibility match the policy and no deletion occurs

#### Scenario: BP-BLUEPRINT-0092-R02-AC-001 — each allowed and forbidden cancellation edge; a flag cannot erase recovery or audit
*Requirement BP-TENANT-CANCEL-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0092-R02-AC-001.*  
*   **Given** a lifecycle with effective times, notices and job or provider dependencies
*   **When** each allowed and forbidden cancellation edge is exercised
*   **Then** forbidden edges are refused and a single flag cannot erase pending recovery or audit

#### Scenario: BP-BLUEPRINT-0093-R01-AC-001 — cancel service: no cascade deletion; deletion plan keeps partial outcomes
*Requirement BP-TENANT-CANCEL-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0093-R01-AC-001.*  
*   **Given** a cancelled service and a data-class deletion plan with hold, provider and backup failures
*   **When** cancellation and then the plan execute
*   **Then** nothing cascades from the cancellation and explicit partial outcomes are retained until reconciled

#### Scenario: BP-TENANT-DELETE-AC-001 — legal holds win; all stores inventoried; partial failure resumes idempotently
*Requirement BP-TENANT-DELETE-001; PRODUCT_SPEC criterion BP-TENANT-DELETE-AC-001.*  
*   **Given** a deletion plan with a legal hold, immutable-history exceptions and stores in Auth, database, storage, search, event, job, cache, device, provider and backup
*   **When** the plan executes, partially fails and resumes
*   **Then** holds and immutable-history exceptions win, every store outcome is inventoried, resume is idempotent and irreversible omissions are disclosed

#### Scenario: BP-BLUEPRINT-0092-R04-AC-001 — each allowed and forbidden delete edge; a flag cannot erase recovery or audit
*Requirement BP-TENANT-DELETE-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0092-R04-AC-001.*  
*   **Given** a lifecycle with effective times, notices and job or provider dependencies
*   **When** each allowed and forbidden deletion edge is exercised
*   **Then** forbidden edges are refused and a single flag cannot erase pending recovery or audit

#### Scenario: BP-BLUEPRINT-0093-R02-AC-001 — delete: no cascade from cancel; hold, provider or backup failure keeps partial outcomes
*Requirement BP-TENANT-DELETE-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0093-R02-AC-001.*  
*   **Given** a cancelled service and a data-class deletion plan with hold, provider and backup failures
*   **When** the plan executes
*   **Then** no cascade occurs and explicit partial outcomes are retained until reconciled

#### Scenario: BP-TENANT-RESTRICT-AC-001 — restriction stops new dependent effects; security, rights, dispute, export, reconciliation remain
*Requirement BP-TENANT-RESTRICT-001; PRODUCT_SPEC criterion BP-TENANT-RESTRICT-AC-001.*  
*   **Given** a tenant restricted at an explicit effective time
*   **When** dependent effects and the retained paths are invoked
*   **Then** new dependent effects stop at the boundary while configured security, rights, billing-dispute, export, reconciliation and recovery paths stay least-privilege and audited

#### Scenario: BP-BLUEPRINT-0091-R02-AC-001 — suspend during an initiated provider effect (restrict)
*Requirement BP-TENANT-RESTRICT-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0091-R02-AC-001.*  
*   **Given** a provider effect already initiated
*   **When** the tenant is suspended
*   **Then** new effects are prohibited and least-privilege dispute, export, safety and reconciliation paths work without deleting history

#### Scenario: BP-BLUEPRINT-0092-R01-AC-001 — each allowed and forbidden restriction edge; restriction can be lifted; a flag cannot erase recovery
*Requirement BP-TENANT-RESTRICT-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0092-R01-AC-001.*  
*   **Given** a lifecycle with effective times, notices and job or provider dependencies
*   **When** each allowed and forbidden restriction edge is exercised and the restriction is lifted at an explicit time
*   **Then** forbidden edges are refused, the lift is a separate audited transition and a single flag cannot erase pending recovery or audit

---

### US-36.4 — Create, rename, move, archive and transfer schools under their leaf scope

#### Scenario: BP-SCHOOL-ARCHIVE-AC-001 — archive blocks only specified new operations and preserves history
*Requirement BP-SCHOOL-ARCHIVE-001; PRODUCT_SPEC criterion BP-SCHOOL-ARCHIVE-AC-001.*  
*   **Given** a leaf school with historical financial and academic records and active assignments
*   **When** the school is archived
*   **Then** only the specified new operations are blocked, history and necessary recovery are preserved and no assignment is orphaned or data silently erased

#### Scenario: BP-SCHOOL-CREATE-AC-001 — atomic leaf/profile pair; one pair under concurrency; cross-tenant parent refused
*Requirement BP-SCHOOL-CREATE-001; PRODUCT_SPEC criterion BP-SCHOOL-CREATE-AC-001.*  
*   **Given** an authorized actor and a group root
*   **When** the paired school-profile insert fails
*   **And** concurrent and retried requests create the school
*   **And** a cross-tenant parent, swapped subject or partial owner authorization is used
*   **Then** no leaf organization or orphan topology remains after the failure
*   **And** exactly one paired leaf and profile exists
*   **And** the cross-tenant, swapped and partial-authorization attempts are refused and the same durable operation remains available for recovery

#### Scenario: BP-SCHOOL-MOVE-AC-001 — cross-tenant or source-only move refused; history attributable
*Requirement BP-SCHOOL-MOVE-001; PRODUCT_SPEC criterion BP-SCHOOL-MOVE-AC-001.*  
*   **Given** a leaf school within a tenant topology
*   **When** a cross-tenant move or a move with source-only grant is attempted, and a valid move is interrupted
*   **Then** the cross-tenant and source-only moves are refused, history and one-school-per-leaf predicates stay attributable and partial reparenting is never exposed as complete

#### Scenario: BP-SCHOOL-RENAME-AC-001 — rename preserves identity and references; replay returns the same version
*Requirement BP-SCHOOL-RENAME-001; PRODUCT_SPEC criterion BP-SCHOOL-RENAME-AC-001.*  
*   **Given** a leaf school with academic and financial references
*   **When** the display name is renamed and the request is replayed
*   **Then** tenant, group, school identity and all references are preserved, the replay returns the same version and the label grants no access

#### Scenario: BP-STAFF-SCHOOL-TRANSFER-AC-001 — source-only or destination-only authority cannot transfer; concurrency yields one transition
*Requirement BP-STAFF-SCHOOL-TRANSFER-001; PRODUCT_SPEC criterion BP-STAFF-SCHOOL-TRANSFER-AC-001.*  
*   **Given** a staff assignment and two sibling schools
*   **When** an actor with source-only or destination-only authority tries to transfer
*   **And** two transfers race
*   **And** the school_id is edited
*   **Then** the one-sided transfers are refused
*   **And** one attributable transition results and prior assignment history persists
*   **And** editing school_id does not broaden resource access

#### Scenario: AS-FR-017a-1 — the person to transfer is chosen from a list
*Requirement FR-017a. Tests: `FR-017a` cases in `backend/src/auth/role-grants/testing/tenant-owner-routes.repo-contract.test.ts` and `apps/portal/src/pages/tenancy-lifecycle/FR-017a.StaffTransferForm.test.tsx`.*
*   **Given** the recorded tenant owner, stepped up, on the transfer screen
*   **When** the source school is chosen
*   **Then** only that school's staff are offered, and the chosen person is transferred
*   **And** without the owner record, after it ended, in a support session, or for another tenant's school, nothing is listed

---

### US-36.5 — Claim a slug and verify a domain without gaining access

#### Scenario: BP-TENANT-DOMAIN-VERIFY-AC-001 — stale or replayed proof, swapped tenant or conflicting owner cannot bind a domain
*Requirement BP-TENANT-DOMAIN-VERIFY-001; PRODUCT_SPEC criterion BP-TENANT-DOMAIN-VERIFY-AC-001.*  
*   **Given** a domain claim and its provider challenge
*   **When** stale or replayed proof, a swapped tenant and a conflicting ownership claim are presented, and the domain is later lost
*   **Then** none binds the domain, verification grants no tenant access and domain loss follows auditable removal and recovery

#### Scenario: BP-TENANT-SLUG-CLAIM-AC-001 — concurrent identical claims yield one owner; expiry reconciles; a slug grants no authority
*Requirement BP-TENANT-SLUG-CLAIM-001; PRODUCT_SPEC criterion BP-TENANT-SLUG-CLAIM-AC-001.*  
*   **Given** a slug namespace
*   **When** two identical claims race
*   **And** a claim expires and a response is lost
*   **Then** one namespace owner is bound
*   **And** the same claim is reconciled
*   **And** possession of a slug grants no session, tenant or school authority

---

### US-36.6 — Reserve quota without oversubscription and prove adverse tenancy paths

#### Scenario: BP-BLUEPRINT-0098-AC-001 — two-tenant sibling-leaf acceptance: bootstrap races, revocation, RLS, restore, with failing mutations
*Requirement BP-BLUEPRINT-0098-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0098-AC-001.*  
*   **Given** separate principals across two tenants and sibling leaves
*   **When** the suite exercises bootstrap races, revocation between queue and effect, role-specific RLS and restore isolation, each with a mutation
*   **Then** every mutation makes its case fail and the unmutated suite passes

#### Scenario: BP-QUOTA-RESERVATION-AC-001 — one remaining unit, two instances: one winner; ambiguous effect retains its reservation
*Requirement BP-QUOTA-RESERVATION-001; PRODUCT_SPEC criterion BP-QUOTA-RESERVATION-AC-001.*  
*   **Given** one remaining quota unit and two Vercel instances
*   **When** both race to reserve it
*   **And** an external effect for the winner is ambiguous
*   **Then** exactly one reservation is obtained and the other is denied
*   **And** the winner's reservation is retained until outcome proof permits release

---

## Test Coverage Map

Rows follow `features/anchors/BPA-TENANCY-LIFECYCLE.json` exactly: one row per `ac_map` entry of each graph task. "existing" marks a case already present in the live repository whose full name is quoted verbatim and covers the criterion's core (extend it where the criterion adds sub-cases); "new" marks a case the owning task must add RED-first under the quoted full name (describe + test title).

| Scenario | Task | Requirement | AC | Executable anchor |
|----------|------|-------------|----|-------------------|
| US-36.6 BP-BLUEPRINT-0098-AC-001 — two-tenant sibling-leaf acceptance: bootstrap races, revocation, RLS, restore, with failing mutations (spec) | D1 | BP-BLUEPRINT-0098-001 | BP-BLUEPRINT-0098-AC-001 | `SPEC-CASE requirement-trace` |
| US-36.6 BP-QUOTA-RESERVATION-AC-001 — one remaining unit, two instances: one winner; ambiguous effect retains its reservation (spec) | D1 | BP-QUOTA-RESERVATION-001 | BP-QUOTA-RESERVATION-AC-001 | `SPEC-CASE requirement-trace` |
| US-36.1 BP-AUTHORITY-AC-001 — each mutable authority condition changed before, between and after an effect (spec) | D1 | BP-REVOCATION-001 | BP-AUTHORITY-AC-001 | `SPEC-CASE requirement-trace` |
| US-36.1 BP-BLUEPRINT-0091-R03-AC-001 — suspend during an initiated provider effect keeps least-privilege paths (spec) | D1 | BP-REVOCATION-001 | BP-BLUEPRINT-0091-R03-AC-001 | `SPEC-CASE requirement-trace` |
| US-36.1 BP-BLUEPRINT-0096-R01-AC-001 — revoke on instance A; instance B denies new work via durable generation (spec) | D1 | BP-REVOCATION-001 | BP-BLUEPRINT-0096-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-36.1 BP-BLUEPRINT-0097-R01-AC-001 — revoke after capability issue or provider initiation: deny renewal, retain reconciliation (spec) | D1 | BP-REVOCATION-001 | BP-BLUEPRINT-0097-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-36.1 BP-BLUEPRINT-0139-R01-AC-001 — revoke between queueing and initiation denies; after initiation preserves reconciliation (spec) | D1 | BP-REVOCATION-001 | BP-BLUEPRINT-0139-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-36.1 BP-BLUEPRINT-0155-R02-AC-001 — stolen handle, fixation, clock expiry, stale instance, offline replay and narrowing are denied (spec) | D1 | BP-REVOCATION-001 | BP-BLUEPRINT-0155-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-36.1 BP-BLUEPRINT-0266-R01-AC-001 — revoking profile, subscription and role after initiation denies new payments, allows reconciliation (spec) | D1 | BP-REVOCATION-001 | BP-BLUEPRINT-0266-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-36.2 BP-SAAS-ACTIVATE-AC-001 — client request, invoice or provider acceptance alone cannot activate; replay reconciles one subscription (spec) | D1 | BP-SAAS-ACTIVATE-001 | BP-SAAS-ACTIVATE-AC-001 | `SPEC-CASE requirement-trace` |
| US-36.2 BP-BLUEPRINT-0086-R03-AC-001 — no approved offer: no free plan, trial duration or feature activation (activate) (spec) | D1 | BP-SAAS-ACTIVATE-001 | BP-BLUEPRINT-0086-R03-AC-001 | `SPEC-CASE requirement-trace` |
| US-36.2 BP-BLUEPRINT-0106-R01-AC-001 — client plan request and provider prompt alone cannot activate a subscription (spec) | D1 | BP-SAAS-ACTIVATE-001 | BP-BLUEPRINT-0106-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-36.2 BP-BLUEPRINT-0468-R03-AC-001 — selecting a plan or trial in the UI grants no entitlement while unapproved (activate) (spec) | D1 | BP-SAAS-ACTIVATE-001 | BP-BLUEPRINT-0468-R03-AC-001 | `SPEC-CASE requirement-trace` |
| US-36.2 BP-SAAS-CATALOG-AC-001 — stale, wrong-country, expired or manipulated offers never become terms; absence is unavailable (spec) | D1 | BP-SAAS-CATALOG-001 | BP-SAAS-CATALOG-AC-001 | `SPEC-CASE requirement-trace` |
| US-36.2 BP-BLUEPRINT-0086-R01-AC-001 — no approved offer: no free plan, trial duration or feature activation (catalogue) (spec) | D1 | BP-SAAS-CATALOG-001 | BP-BLUEPRINT-0086-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-36.2 BP-BLUEPRINT-0468-R01-AC-001 — selecting a plan or trial in the UI grants no entitlement while unapproved (catalogue) (spec) | D1 | BP-SAAS-CATALOG-001 | BP-BLUEPRINT-0468-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-36.3 BP-SAAS-SUSPEND-AC-001 — suspension stops only mapped operations; retained paths stay available (spec) | D1 | BP-SAAS-SUSPEND-001 | BP-SAAS-SUSPEND-AC-001 | `SPEC-CASE requirement-trace` |
| US-36.3 BP-BLUEPRINT-0091-R01-AC-001 — suspend during an initiated provider effect (suspend) (spec) | D1 | BP-SAAS-SUSPEND-001 | BP-BLUEPRINT-0091-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-36.2 BP-SAAS-TRIAL-AC-001 — duplicate start, eligibility, skew, cancellation and expiry cannot extend or silently convert a trial (spec) | D1 | BP-SAAS-TRIAL-001 | BP-SAAS-TRIAL-AC-001 | `SPEC-CASE requirement-trace` |
| US-36.2 BP-BLUEPRINT-0086-R02-AC-001 — no approved offer: no free plan, trial duration or feature activation (trial) (spec) | D1 | BP-SAAS-TRIAL-001 | BP-BLUEPRINT-0086-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-36.2 BP-BLUEPRINT-0106-R02-AC-001 — client plan request and provider prompt cannot start or convert a trial (spec) | D1 | BP-SAAS-TRIAL-001 | BP-BLUEPRINT-0106-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-36.2 BP-BLUEPRINT-0468-R02-AC-001 — selecting a plan or trial in the UI grants no entitlement while unapproved (trial) (spec) | D1 | BP-SAAS-TRIAL-001 | BP-BLUEPRINT-0468-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-36.4 BP-SCHOOL-ARCHIVE-AC-001 — archive blocks only specified new operations and preserves history (spec) | D1 | BP-SCHOOL-ARCHIVE-001 | BP-SCHOOL-ARCHIVE-AC-001 | `SPEC-CASE requirement-trace` |
| US-36.4 BP-SCHOOL-CREATE-AC-001 — atomic leaf/profile pair; one pair under concurrency; cross-tenant parent refused (spec) | D1 | BP-SCHOOL-CREATE-001 | BP-SCHOOL-CREATE-AC-001 | `SPEC-CASE requirement-trace` |
| US-36.4 BP-SCHOOL-MOVE-AC-001 — cross-tenant or source-only move refused; history attributable (spec) | D1 | BP-SCHOOL-MOVE-001 | BP-SCHOOL-MOVE-AC-001 | `SPEC-CASE requirement-trace` |
| US-36.4 BP-SCHOOL-RENAME-AC-001 — rename preserves identity and references; replay returns the same version (spec) | D1 | BP-SCHOOL-RENAME-001 | BP-SCHOOL-RENAME-AC-001 | `SPEC-CASE requirement-trace` |
| US-36.4 BP-STAFF-SCHOOL-TRANSFER-AC-001 — source-only or destination-only authority cannot transfer; concurrency yields one transition (spec) | D1 | BP-STAFF-SCHOOL-TRANSFER-001 | BP-STAFF-SCHOOL-TRANSFER-AC-001 | `SPEC-CASE requirement-trace` |
| US-36.3 BP-TENANT-CANCEL-AC-001 — notice, effective time, provider stop, retained access and reactivation match policy under replay (spec) | D1 | BP-TENANT-CANCEL-001 | BP-TENANT-CANCEL-AC-001 | `SPEC-CASE requirement-trace` |
| US-36.3 BP-BLUEPRINT-0092-R02-AC-001 — each allowed and forbidden cancellation edge; a flag cannot erase recovery or audit (spec) | D1 | BP-TENANT-CANCEL-001 | BP-BLUEPRINT-0092-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-36.3 BP-BLUEPRINT-0093-R01-AC-001 — cancel service: no cascade deletion; deletion plan keeps partial outcomes (spec) | D1 | BP-TENANT-CANCEL-001 | BP-BLUEPRINT-0093-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-36.3 BP-TENANT-DELETE-AC-001 — legal holds win; all stores inventoried; partial failure resumes idempotently (spec) | D1 | BP-TENANT-DELETE-001 | BP-TENANT-DELETE-AC-001 | `SPEC-CASE requirement-trace` |
| US-36.3 BP-BLUEPRINT-0092-R04-AC-001 — each allowed and forbidden delete edge; a flag cannot erase recovery or audit (spec) | D1 | BP-TENANT-DELETE-001 | BP-BLUEPRINT-0092-R04-AC-001 | `SPEC-CASE requirement-trace` |
| US-36.3 BP-BLUEPRINT-0093-R02-AC-001 — delete: no cascade from cancel; hold, provider or backup failure keeps partial outcomes (spec) | D1 | BP-TENANT-DELETE-001 | BP-BLUEPRINT-0093-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-36.5 BP-TENANT-DOMAIN-VERIFY-AC-001 — stale or replayed proof, swapped tenant or conflicting owner cannot bind a domain (spec) | D1 | BP-TENANT-DOMAIN-VERIFY-001 | BP-TENANT-DOMAIN-VERIFY-AC-001 | `SPEC-CASE requirement-trace` |
| US-36.3 BP-TENANT-RESTRICT-AC-001 — restriction stops new dependent effects; security, rights, dispute, export, reconciliation remain (spec) | D1 | BP-TENANT-RESTRICT-001 | BP-TENANT-RESTRICT-AC-001 | `SPEC-CASE requirement-trace` |
| US-36.3 BP-BLUEPRINT-0091-R02-AC-001 — suspend during an initiated provider effect (restrict) (spec) | D1 | BP-TENANT-RESTRICT-001 | BP-BLUEPRINT-0091-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-36.3 BP-BLUEPRINT-0092-R01-AC-001 — each allowed and forbidden restriction edge; restriction can be lifted; a flag cannot erase recovery (spec) | D1 | BP-TENANT-RESTRICT-001 | BP-BLUEPRINT-0092-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-36.5 BP-TENANT-SLUG-CLAIM-AC-001 — concurrent identical claims yield one owner; expiry reconciles; a slug grants no authority (spec) | D1 | BP-TENANT-SLUG-CLAIM-001 | BP-TENANT-SLUG-CLAIM-AC-001 | `SPEC-CASE requirement-trace` |
| US-36.6 BP-BLUEPRINT-0098-AC-001 — two-tenant sibling-leaf acceptance: bootstrap races, revocation, RLS, restore, with failing mutations (new) | D2 | BP-BLUEPRINT-0098-001 | BP-BLUEPRINT-0098-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-policy-helper.spec.ts::BPA-TENANCY-LIFECYCLE D2 BP-BLUEPRINT-0098-AC-001: two-tenant sibling-leaf acceptance: bootstrap races, revocation, RLS, restore, with failing mutations` |
| US-36.6 BP-QUOTA-RESERVATION-AC-001 — one remaining unit, two instances: one winner; ambiguous effect retains its reservation (new) | D2 | BP-QUOTA-RESERVATION-001 | BP-QUOTA-RESERVATION-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-policy-helper.spec.ts::BPA-TENANCY-LIFECYCLE D2 BP-QUOTA-RESERVATION-AC-001: one remaining unit, two instances: one winner; ambiguous effect retains its reservation` |
| US-36.1 BP-AUTHORITY-AC-001 — each mutable authority condition changed before, between and after an effect (new) | D2 | BP-REVOCATION-001 | BP-AUTHORITY-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-policy-helper.spec.ts::BPA-TENANCY-LIFECYCLE D2 BP-AUTHORITY-AC-001: each mutable authority condition changed before, between and after an effect` |
| US-36.1 BP-BLUEPRINT-0091-R03-AC-001 — suspend during an initiated provider effect keeps least-privilege paths (new) | D2 | BP-REVOCATION-001 | BP-BLUEPRINT-0091-R03-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-policy-helper.spec.ts::BPA-TENANCY-LIFECYCLE D2 BP-BLUEPRINT-0091-R03-AC-001: suspend during an initiated provider effect keeps least-privilege paths` |
| US-36.1 BP-BLUEPRINT-0096-R01-AC-001 — revoke on instance A; instance B denies new work via durable generation (new) | D2 | BP-REVOCATION-001 | BP-BLUEPRINT-0096-R01-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-policy-helper.spec.ts::BPA-TENANCY-LIFECYCLE D2 BP-BLUEPRINT-0096-R01-AC-001: revoke on instance A; instance B denies new work via durable generation` |
| US-36.1 BP-BLUEPRINT-0097-R01-AC-001 — revoke after capability issue or provider initiation: deny renewal, retain reconciliation (new) | D2 | BP-REVOCATION-001 | BP-BLUEPRINT-0097-R01-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-policy-helper.spec.ts::BPA-TENANCY-LIFECYCLE D2 BP-BLUEPRINT-0097-R01-AC-001: revoke after capability issue or provider initiation: deny renewal, retain reconciliation` |
| US-36.1 BP-BLUEPRINT-0139-R01-AC-001 — revoke between queueing and initiation denies; after initiation preserves reconciliation (new) | D2 | BP-REVOCATION-001 | BP-BLUEPRINT-0139-R01-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-policy-helper.spec.ts::BPA-TENANCY-LIFECYCLE D2 BP-BLUEPRINT-0139-R01-AC-001: revoke between queueing and initiation denies; after initiation preserves reconciliation` |
| US-36.1 BP-BLUEPRINT-0155-R02-AC-001 — stolen handle, fixation, clock expiry, stale instance, offline replay and narrowing are denied (new) | D2 | BP-REVOCATION-001 | BP-BLUEPRINT-0155-R02-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-policy-helper.spec.ts::BPA-TENANCY-LIFECYCLE D2 BP-BLUEPRINT-0155-R02-AC-001: stolen handle, fixation, clock expiry, stale instance, offline replay and narrowing are denied` |
| US-36.1 BP-BLUEPRINT-0266-R01-AC-001 — revoking profile, subscription and role after initiation denies new payments, allows reconciliation (new) | D2 | BP-REVOCATION-001 | BP-BLUEPRINT-0266-R01-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-policy-helper.spec.ts::BPA-TENANCY-LIFECYCLE D2 BP-BLUEPRINT-0266-R01-AC-001: revoking profile, subscription and role after initiation denies new payments, allows reconciliation` |
| US-36.2 BP-SAAS-ACTIVATE-AC-001 — client request, invoice or provider acceptance alone cannot activate; replay reconciles one subscription (new) | D2 | BP-SAAS-ACTIVATE-001 | BP-SAAS-ACTIVATE-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-policy-helper.spec.ts::BPA-TENANCY-LIFECYCLE D2 BP-SAAS-ACTIVATE-AC-001: client request, invoice or provider acceptance alone cannot activate; replay reconciles one subscription` |
| US-36.2 BP-BLUEPRINT-0086-R03-AC-001 — no approved offer: no free plan, trial duration or feature activation (activate) (new) | D2 | BP-SAAS-ACTIVATE-001 | BP-BLUEPRINT-0086-R03-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-policy-helper.spec.ts::BPA-TENANCY-LIFECYCLE D2 BP-BLUEPRINT-0086-R03-AC-001: no approved offer: no free plan, trial duration or feature activation (activate)` |
| US-36.2 BP-BLUEPRINT-0106-R01-AC-001 — client plan request and provider prompt alone cannot activate a subscription (new) | D2 | BP-SAAS-ACTIVATE-001 | BP-BLUEPRINT-0106-R01-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-policy-helper.spec.ts::BPA-TENANCY-LIFECYCLE D2 BP-BLUEPRINT-0106-R01-AC-001: client plan request and provider prompt alone cannot activate a subscription` |
| US-36.2 BP-BLUEPRINT-0468-R03-AC-001 — selecting a plan or trial in the UI grants no entitlement while unapproved (activate) (new) | D2 | BP-SAAS-ACTIVATE-001 | BP-BLUEPRINT-0468-R03-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-policy-helper.spec.ts::BPA-TENANCY-LIFECYCLE D2 BP-BLUEPRINT-0468-R03-AC-001: selecting a plan or trial in the UI grants no entitlement while unapproved (activate)` |
| US-36.2 BP-SAAS-CATALOG-AC-001 — stale, wrong-country, expired or manipulated offers never become terms; absence is unavailable (new) | D2 | BP-SAAS-CATALOG-001 | BP-SAAS-CATALOG-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-policy-helper.spec.ts::BPA-TENANCY-LIFECYCLE D2 BP-SAAS-CATALOG-AC-001: stale, wrong-country, expired or manipulated offers never become terms; absence is unavailable` |
| US-36.2 BP-BLUEPRINT-0086-R01-AC-001 — no approved offer: no free plan, trial duration or feature activation (catalogue) (new) | D2 | BP-SAAS-CATALOG-001 | BP-BLUEPRINT-0086-R01-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-policy-helper.spec.ts::BPA-TENANCY-LIFECYCLE D2 BP-BLUEPRINT-0086-R01-AC-001: no approved offer: no free plan, trial duration or feature activation (catalogue)` |
| US-36.2 BP-BLUEPRINT-0468-R01-AC-001 — selecting a plan or trial in the UI grants no entitlement while unapproved (catalogue) (new) | D2 | BP-SAAS-CATALOG-001 | BP-BLUEPRINT-0468-R01-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-policy-helper.spec.ts::BPA-TENANCY-LIFECYCLE D2 BP-BLUEPRINT-0468-R01-AC-001: selecting a plan or trial in the UI grants no entitlement while unapproved (catalogue)` |
| US-36.3 BP-SAAS-SUSPEND-AC-001 — suspension stops only mapped operations; retained paths stay available (new) | D2 | BP-SAAS-SUSPEND-001 | BP-SAAS-SUSPEND-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-policy-helper.spec.ts::BPA-TENANCY-LIFECYCLE D2 BP-SAAS-SUSPEND-AC-001: suspension stops only mapped operations; retained paths stay available` |
| US-36.3 BP-BLUEPRINT-0091-R01-AC-001 — suspend during an initiated provider effect (suspend) (new) | D2 | BP-SAAS-SUSPEND-001 | BP-BLUEPRINT-0091-R01-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-policy-helper.spec.ts::BPA-TENANCY-LIFECYCLE D2 BP-BLUEPRINT-0091-R01-AC-001: suspend during an initiated provider effect (suspend)` |
| US-36.2 BP-SAAS-TRIAL-AC-001 — duplicate start, eligibility, skew, cancellation and expiry cannot extend or silently convert a trial (new) | D2 | BP-SAAS-TRIAL-001 | BP-SAAS-TRIAL-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-policy-helper.spec.ts::BPA-TENANCY-LIFECYCLE D2 BP-SAAS-TRIAL-AC-001: duplicate start, eligibility, skew, cancellation and expiry cannot extend or silently convert a trial` |
| US-36.2 BP-BLUEPRINT-0086-R02-AC-001 — no approved offer: no free plan, trial duration or feature activation (trial) (new) | D2 | BP-SAAS-TRIAL-001 | BP-BLUEPRINT-0086-R02-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-policy-helper.spec.ts::BPA-TENANCY-LIFECYCLE D2 BP-BLUEPRINT-0086-R02-AC-001: no approved offer: no free plan, trial duration or feature activation (trial)` |
| US-36.2 BP-BLUEPRINT-0106-R02-AC-001 — client plan request and provider prompt cannot start or convert a trial (new) | D2 | BP-SAAS-TRIAL-001 | BP-BLUEPRINT-0106-R02-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-policy-helper.spec.ts::BPA-TENANCY-LIFECYCLE D2 BP-BLUEPRINT-0106-R02-AC-001: client plan request and provider prompt cannot start or convert a trial` |
| US-36.2 BP-BLUEPRINT-0468-R02-AC-001 — selecting a plan or trial in the UI grants no entitlement while unapproved (trial) (new) | D2 | BP-SAAS-TRIAL-001 | BP-BLUEPRINT-0468-R02-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-policy-helper.spec.ts::BPA-TENANCY-LIFECYCLE D2 BP-BLUEPRINT-0468-R02-AC-001: selecting a plan or trial in the UI grants no entitlement while unapproved (trial)` |
| US-36.4 BP-SCHOOL-ARCHIVE-AC-001 — archive blocks only specified new operations and preserves history (new) | D2 | BP-SCHOOL-ARCHIVE-001 | BP-SCHOOL-ARCHIVE-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-policy-helper.spec.ts::BPA-TENANCY-LIFECYCLE D2 BP-SCHOOL-ARCHIVE-AC-001: archive blocks only specified new operations and preserves history` |
| US-36.4 BP-SCHOOL-CREATE-AC-001 — atomic leaf/profile pair; one pair under concurrency; cross-tenant parent refused (new) | D2 | BP-SCHOOL-CREATE-001 | BP-SCHOOL-CREATE-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-policy-helper.spec.ts::BPA-TENANCY-LIFECYCLE D2 BP-SCHOOL-CREATE-AC-001: atomic leaf/profile pair; one pair under concurrency; cross-tenant parent refused` |
| US-36.4 BP-SCHOOL-MOVE-AC-001 — cross-tenant or source-only move refused; history attributable (new) | D2 | BP-SCHOOL-MOVE-001 | BP-SCHOOL-MOVE-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-policy-helper.spec.ts::BPA-TENANCY-LIFECYCLE D2 BP-SCHOOL-MOVE-AC-001: cross-tenant or source-only move refused; history attributable` |
| US-36.4 BP-SCHOOL-RENAME-AC-001 — rename preserves identity and references; replay returns the same version (new) | D2 | BP-SCHOOL-RENAME-001 | BP-SCHOOL-RENAME-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-policy-helper.spec.ts::BPA-TENANCY-LIFECYCLE D2 BP-SCHOOL-RENAME-AC-001: rename preserves identity and references; replay returns the same version` |
| US-36.4 BP-STAFF-SCHOOL-TRANSFER-AC-001 — source-only or destination-only authority cannot transfer; concurrency yields one transition (new) | D2 | BP-STAFF-SCHOOL-TRANSFER-001 | BP-STAFF-SCHOOL-TRANSFER-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-policy-helper.spec.ts::BPA-TENANCY-LIFECYCLE D2 BP-STAFF-SCHOOL-TRANSFER-AC-001: source-only or destination-only authority cannot transfer; concurrency yields one transition` |
| US-36.3 BP-TENANT-CANCEL-AC-001 — notice, effective time, provider stop, retained access and reactivation match policy under replay (new) | D2 | BP-TENANT-CANCEL-001 | BP-TENANT-CANCEL-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-policy-helper.spec.ts::BPA-TENANCY-LIFECYCLE D2 BP-TENANT-CANCEL-AC-001: notice, effective time, provider stop, retained access and reactivation match policy under replay` |
| US-36.3 BP-BLUEPRINT-0092-R02-AC-001 — each allowed and forbidden cancellation edge; a flag cannot erase recovery or audit (new) | D2 | BP-TENANT-CANCEL-001 | BP-BLUEPRINT-0092-R02-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-policy-helper.spec.ts::BPA-TENANCY-LIFECYCLE D2 BP-BLUEPRINT-0092-R02-AC-001: each allowed and forbidden cancellation edge; a flag cannot erase recovery or audit` |
| US-36.3 BP-BLUEPRINT-0093-R01-AC-001 — cancel service: no cascade deletion; deletion plan keeps partial outcomes (new) | D2 | BP-TENANT-CANCEL-001 | BP-BLUEPRINT-0093-R01-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-policy-helper.spec.ts::BPA-TENANCY-LIFECYCLE D2 BP-BLUEPRINT-0093-R01-AC-001: cancel service: no cascade deletion; deletion plan keeps partial outcomes` |
| US-36.3 BP-TENANT-DELETE-AC-001 — legal holds win; all stores inventoried; partial failure resumes idempotently (new) | D2 | BP-TENANT-DELETE-001 | BP-TENANT-DELETE-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-policy-helper.spec.ts::BPA-TENANCY-LIFECYCLE D2 BP-TENANT-DELETE-AC-001: legal holds win; all stores inventoried; partial failure resumes idempotently` |
| US-36.3 BP-BLUEPRINT-0092-R04-AC-001 — each allowed and forbidden delete edge; a flag cannot erase recovery or audit (new) | D2 | BP-TENANT-DELETE-001 | BP-BLUEPRINT-0092-R04-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-policy-helper.spec.ts::BPA-TENANCY-LIFECYCLE D2 BP-BLUEPRINT-0092-R04-AC-001: each allowed and forbidden delete edge; a flag cannot erase recovery or audit` |
| US-36.3 BP-BLUEPRINT-0093-R02-AC-001 — delete: no cascade from cancel; hold, provider or backup failure keeps partial outcomes (new) | D2 | BP-TENANT-DELETE-001 | BP-BLUEPRINT-0093-R02-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-policy-helper.spec.ts::BPA-TENANCY-LIFECYCLE D2 BP-BLUEPRINT-0093-R02-AC-001: delete: no cascade from cancel; hold, provider or backup failure keeps partial outcomes` |
| US-36.5 BP-TENANT-DOMAIN-VERIFY-AC-001 — stale or replayed proof, swapped tenant or conflicting owner cannot bind a domain (new) | D2 | BP-TENANT-DOMAIN-VERIFY-001 | BP-TENANT-DOMAIN-VERIFY-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-policy-helper.spec.ts::BPA-TENANCY-LIFECYCLE D2 BP-TENANT-DOMAIN-VERIFY-AC-001: stale or replayed proof, swapped tenant or conflicting owner cannot bind a domain` |
| US-36.3 BP-TENANT-RESTRICT-AC-001 — restriction stops new dependent effects; security, rights, dispute, export, reconciliation remain (new) | D2 | BP-TENANT-RESTRICT-001 | BP-TENANT-RESTRICT-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-policy-helper.spec.ts::BPA-TENANCY-LIFECYCLE D2 BP-TENANT-RESTRICT-AC-001: restriction stops new dependent effects; security, rights, dispute, export, reconciliation remain` |
| US-36.3 BP-BLUEPRINT-0091-R02-AC-001 — suspend during an initiated provider effect (restrict) (new) | D2 | BP-TENANT-RESTRICT-001 | BP-BLUEPRINT-0091-R02-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-policy-helper.spec.ts::BPA-TENANCY-LIFECYCLE D2 BP-BLUEPRINT-0091-R02-AC-001: suspend during an initiated provider effect (restrict)` |
| US-36.3 BP-BLUEPRINT-0092-R01-AC-001 — each allowed and forbidden restriction edge; restriction can be lifted; a flag cannot erase recovery (new) | D2 | BP-TENANT-RESTRICT-001 | BP-BLUEPRINT-0092-R01-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-policy-helper.spec.ts::BPA-TENANCY-LIFECYCLE D2 BP-BLUEPRINT-0092-R01-AC-001: each allowed and forbidden restriction edge; restriction can be lifted; a flag cannot erase recovery` |
| US-36.5 BP-TENANT-SLUG-CLAIM-AC-001 — concurrent identical claims yield one owner; expiry reconciles; a slug grants no authority (new) | D2 | BP-TENANT-SLUG-CLAIM-001 | BP-TENANT-SLUG-CLAIM-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-policy-helper.spec.ts::BPA-TENANCY-LIFECYCLE D2 BP-TENANT-SLUG-CLAIM-AC-001: concurrent identical claims yield one owner; expiry reconciles; a slug grants no authority` |
| US-36.6 BP-BLUEPRINT-0098-AC-001 — two-tenant sibling-leaf acceptance: bootstrap races, revocation, RLS, restore, with failing mutations (new) | D3 | BP-BLUEPRINT-0098-001 | BP-BLUEPRINT-0098-AC-001 | `JEST-CASE backend/src/organization/organization-init.service.spec.ts::BPA-TENANCY-LIFECYCLE D3 BP-BLUEPRINT-0098-AC-001: two-tenant sibling-leaf acceptance: bootstrap races, revocation, RLS, restore, with failing mutations` |
| US-36.6 BP-QUOTA-RESERVATION-AC-001 — one remaining unit, two instances: one winner; ambiguous effect retains its reservation (new) | D3 | BP-QUOTA-RESERVATION-001 | BP-QUOTA-RESERVATION-AC-001 | `JEST-CASE backend/src/entitlements/entitlements-quota.service.spec.ts::BPA-TENANCY-LIFECYCLE D3 BP-QUOTA-RESERVATION-AC-001: one remaining unit, two instances: one winner; ambiguous effect retains its reservation` |
| US-36.1 BP-AUTHORITY-AC-001 — each mutable authority condition changed before, between and after an effect (new) | D3 | BP-REVOCATION-001 | BP-AUTHORITY-AC-001 | `JEST-CASE backend/src/entitlements/entitlements-failclosed.helper.spec.ts::BPA-TENANCY-LIFECYCLE D3 BP-AUTHORITY-AC-001: each mutable authority condition changed before, between and after an effect` |
| US-36.1 BP-BLUEPRINT-0091-R03-AC-001 — suspend during an initiated provider effect keeps least-privilege paths (new) | D3 | BP-REVOCATION-001 | BP-BLUEPRINT-0091-R03-AC-001 | `JEST-CASE backend/src/subscriptions/subscription-status.service.spec.ts::BPA-TENANCY-LIFECYCLE D3 BP-BLUEPRINT-0091-R03-AC-001: suspend during an initiated provider effect keeps least-privilege paths` |
| US-36.1 BP-BLUEPRINT-0096-R01-AC-001 — revoke on instance A; instance B denies new work via durable generation (new) | D3 | BP-REVOCATION-001 | BP-BLUEPRINT-0096-R01-AC-001 | `JEST-CASE backend/src/subscriptions/subscription-cache.service.spec.ts::BPA-TENANCY-LIFECYCLE D3 BP-BLUEPRINT-0096-R01-AC-001: revoke on instance A; instance B denies new work via durable generation` |
| US-36.1 BP-BLUEPRINT-0097-R01-AC-001 — revoke after capability issue or provider initiation: deny renewal, retain reconciliation (new) | D3 | BP-REVOCATION-001 | BP-BLUEPRINT-0097-R01-AC-001 | `JEST-CASE backend/src/entitlements/feature-entitlement.guard.spec.ts::BPA-TENANCY-LIFECYCLE D3 BP-BLUEPRINT-0097-R01-AC-001: revoke after capability issue or provider initiation: deny renewal, retain reconciliation` |
| US-36.1 BP-BLUEPRINT-0139-R01-AC-001 — revoke between queueing and initiation denies; after initiation preserves reconciliation (new) | D3 | BP-REVOCATION-001 | BP-BLUEPRINT-0139-R01-AC-001 | `JEST-CASE backend/src/entitlements/entitlements.service.spec.ts::BPA-TENANCY-LIFECYCLE D3 BP-BLUEPRINT-0139-R01-AC-001: revoke between queueing and initiation denies; after initiation preserves reconciliation` |
| US-36.1 BP-BLUEPRINT-0155-R02-AC-001 — stolen handle, fixation, clock expiry, stale instance, offline replay and narrowing are denied (new) | D3 | BP-REVOCATION-001 | BP-BLUEPRINT-0155-R02-AC-001 | `JEST-CASE backend/src/subscriptions/subscription.service.spec.ts::BPA-TENANCY-LIFECYCLE D3 BP-BLUEPRINT-0155-R02-AC-001: stolen handle, fixation, clock expiry, stale instance, offline replay and narrowing are denied` |
| US-36.1 BP-BLUEPRINT-0266-R01-AC-001 — revoking profile, subscription and role after initiation denies new payments, allows reconciliation (new) | D3 | BP-REVOCATION-001 | BP-BLUEPRINT-0266-R01-AC-001 | `JEST-CASE backend/src/organization/organization-plan-write.service.spec.ts::BPA-TENANCY-LIFECYCLE D3 BP-BLUEPRINT-0266-R01-AC-001: revoking profile, subscription and role after initiation denies new payments, allows reconciliation` |
| US-36.2 BP-SAAS-ACTIVATE-AC-001 — client request, invoice or provider acceptance alone cannot activate; replay reconciles one subscription (new) | D3 | BP-SAAS-ACTIVATE-001 | BP-SAAS-ACTIVATE-AC-001 | `JEST-CASE backend/src/entitlements/entitlements.service.spec.ts::BPA-TENANCY-LIFECYCLE D3 BP-SAAS-ACTIVATE-AC-001: client request, invoice or provider acceptance alone cannot activate; replay reconciles one subscription` |
| US-36.2 BP-BLUEPRINT-0086-R03-AC-001 — no approved offer: no free plan, trial duration or feature activation (activate) (new) | D3 | BP-SAAS-ACTIVATE-001 | BP-BLUEPRINT-0086-R03-AC-001 | `JEST-CASE backend/src/organization/organization-plan-write.service.spec.ts::BPA-TENANCY-LIFECYCLE D3 BP-BLUEPRINT-0086-R03-AC-001: no approved offer: no free plan, trial duration or feature activation (activate)` |
| US-36.2 BP-BLUEPRINT-0106-R01-AC-001 — client plan request and provider prompt alone cannot activate a subscription (existing) | D3 | BP-SAAS-ACTIVATE-001 | BP-BLUEPRINT-0106-R01-AC-001 | `JEST-CASE backend/src/organization/organization-plan-write.service.spec.ts::OrganizationPlanWriteService paywall (tenant-initiated plan changes) has no caller-supplied verification channel that can activate a paid plan` |
| US-36.2 BP-BLUEPRINT-0468-R03-AC-001 — selecting a plan or trial in the UI grants no entitlement while unapproved (activate) (new) | D3 | BP-SAAS-ACTIVATE-001 | BP-BLUEPRINT-0468-R03-AC-001 | `JEST-CASE backend/src/entitlements/entitlements.service.spec.ts::BPA-TENANCY-LIFECYCLE D3 BP-BLUEPRINT-0468-R03-AC-001: selecting a plan or trial in the UI grants no entitlement while unapproved (activate)` |
| US-36.2 BP-SAAS-CATALOG-AC-001 — stale, wrong-country, expired or manipulated offers never become terms; absence is unavailable (new) | D3 | BP-SAAS-CATALOG-001 | BP-SAAS-CATALOG-AC-001 | `JEST-CASE backend/src/entitlements/plan-templates.service.spec.ts::BPA-TENANCY-LIFECYCLE D3 BP-SAAS-CATALOG-AC-001: stale, wrong-country, expired or manipulated offers never become terms; absence is unavailable` |
| US-36.2 BP-BLUEPRINT-0086-R01-AC-001 — no approved offer: no free plan, trial duration or feature activation (catalogue) (new) | D3 | BP-SAAS-CATALOG-001 | BP-BLUEPRINT-0086-R01-AC-001 | `JEST-CASE backend/src/entitlements/plan-templates.service.spec.ts::BPA-TENANCY-LIFECYCLE D3 BP-BLUEPRINT-0086-R01-AC-001: no approved offer: no free plan, trial duration or feature activation (catalogue)` |
| US-36.2 BP-BLUEPRINT-0468-R01-AC-001 — selecting a plan or trial in the UI grants no entitlement while unapproved (catalogue) (new) | D3 | BP-SAAS-CATALOG-001 | BP-BLUEPRINT-0468-R01-AC-001 | `JEST-CASE backend/src/entitlements/plan-templates.controller.spec.ts::BPA-TENANCY-LIFECYCLE D3 BP-BLUEPRINT-0468-R01-AC-001: selecting a plan or trial in the UI grants no entitlement while unapproved (catalogue)` |
| US-36.3 BP-SAAS-SUSPEND-AC-001 — suspension stops only mapped operations; retained paths stay available (new) | D3 | BP-SAAS-SUSPEND-001 | BP-SAAS-SUSPEND-AC-001 | `JEST-CASE backend/src/subscriptions/subscription-status.service.spec.ts::BPA-TENANCY-LIFECYCLE D3 BP-SAAS-SUSPEND-AC-001: suspension stops only mapped operations; retained paths stay available` |
| US-36.3 BP-BLUEPRINT-0091-R01-AC-001 — suspend during an initiated provider effect (suspend) (new) | D3 | BP-SAAS-SUSPEND-001 | BP-BLUEPRINT-0091-R01-AC-001 | `JEST-CASE backend/src/subscriptions/subscription-status.service.spec.ts::BPA-TENANCY-LIFECYCLE D3 BP-BLUEPRINT-0091-R01-AC-001: suspend during an initiated provider effect (suspend)` |
| US-36.2 BP-SAAS-TRIAL-AC-001 — duplicate start, eligibility, skew, cancellation and expiry cannot extend or silently convert a trial (new) | D3 | BP-SAAS-TRIAL-001 | BP-SAAS-TRIAL-AC-001 | `JEST-CASE backend/src/entitlements/entitlements.service.spec.ts::BPA-TENANCY-LIFECYCLE D3 BP-SAAS-TRIAL-AC-001: duplicate start, eligibility, skew, cancellation and expiry cannot extend or silently convert a trial` |
| US-36.2 BP-BLUEPRINT-0086-R02-AC-001 — no approved offer: no free plan, trial duration or feature activation (trial) (new) | D3 | BP-SAAS-TRIAL-001 | BP-BLUEPRINT-0086-R02-AC-001 | `JEST-CASE backend/src/organization/organization-plan-write.service.spec.ts::BPA-TENANCY-LIFECYCLE D3 BP-BLUEPRINT-0086-R02-AC-001: no approved offer: no free plan, trial duration or feature activation (trial)` |
| US-36.2 BP-BLUEPRINT-0106-R02-AC-001 — client plan request and provider prompt cannot start or convert a trial (new) | D3 | BP-SAAS-TRIAL-001 | BP-BLUEPRINT-0106-R02-AC-001 | `JEST-CASE backend/src/entitlements/entitlements.service.spec.ts::BPA-TENANCY-LIFECYCLE D3 BP-BLUEPRINT-0106-R02-AC-001: client plan request and provider prompt cannot start or convert a trial` |
| US-36.2 BP-BLUEPRINT-0468-R02-AC-001 — selecting a plan or trial in the UI grants no entitlement while unapproved (trial) (new) | D3 | BP-SAAS-TRIAL-001 | BP-BLUEPRINT-0468-R02-AC-001 | `JEST-CASE backend/src/entitlements/entitlements.controller.spec.ts::BPA-TENANCY-LIFECYCLE D3 BP-BLUEPRINT-0468-R02-AC-001: selecting a plan or trial in the UI grants no entitlement while unapproved (trial)` |
| US-36.4 BP-SCHOOL-ARCHIVE-AC-001 — archive blocks only specified new operations and preserves history (new) | D3 | BP-SCHOOL-ARCHIVE-001 | BP-SCHOOL-ARCHIVE-AC-001 | `JEST-CASE backend/src/organization/organization-school-write.service.spec.ts::BPA-TENANCY-LIFECYCLE D3 BP-SCHOOL-ARCHIVE-AC-001: archive blocks only specified new operations and preserves history` |
| US-36.4 BP-SCHOOL-CREATE-AC-001 — atomic leaf/profile pair; one pair under concurrency; cross-tenant parent refused (new) | D3 | BP-SCHOOL-CREATE-001 | BP-SCHOOL-CREATE-AC-001 | `JEST-CASE backend/src/organization/organization-init.service.spec.ts::BPA-TENANCY-LIFECYCLE D3 BP-SCHOOL-CREATE-AC-001: atomic leaf/profile pair; one pair under concurrency; cross-tenant parent refused` |
| US-36.4 BP-SCHOOL-MOVE-AC-001 — cross-tenant or source-only move refused; history attributable (new) | D3 | BP-SCHOOL-MOVE-001 | BP-SCHOOL-MOVE-AC-001 | `JEST-CASE backend/src/organization/organization-school-write.service.spec.ts::BPA-TENANCY-LIFECYCLE D3 BP-SCHOOL-MOVE-AC-001: cross-tenant or source-only move refused; history attributable` |
| US-36.4 BP-SCHOOL-RENAME-AC-001 — rename preserves identity and references; replay returns the same version (new) | D3 | BP-SCHOOL-RENAME-001 | BP-SCHOOL-RENAME-AC-001 | `JEST-CASE backend/src/organization/organization-school-write.service.spec.ts::BPA-TENANCY-LIFECYCLE D3 BP-SCHOOL-RENAME-AC-001: rename preserves identity and references; replay returns the same version` |
| US-36.4 BP-STAFF-SCHOOL-TRANSFER-AC-001 — source-only or destination-only authority cannot transfer; concurrency yields one transition (new) | D3 | BP-STAFF-SCHOOL-TRANSFER-001 | BP-STAFF-SCHOOL-TRANSFER-AC-001 | `JEST-CASE backend/src/organization/principal-transfer-transition.helper.spec.ts::BPA-TENANCY-LIFECYCLE D3 BP-STAFF-SCHOOL-TRANSFER-AC-001: source-only or destination-only authority cannot transfer; concurrency yields one transition` |
| US-36.3 BP-TENANT-CANCEL-AC-001 — notice, effective time, provider stop, retained access and reactivation match policy under replay (new) | D3 | BP-TENANT-CANCEL-001 | BP-TENANT-CANCEL-AC-001 | `JEST-CASE backend/src/entitlements/subscription-cancel.helper.spec.ts::BPA-TENANCY-LIFECYCLE D3 BP-TENANT-CANCEL-AC-001: notice, effective time, provider stop, retained access and reactivation match policy under replay` |
| US-36.3 BP-BLUEPRINT-0092-R02-AC-001 — each allowed and forbidden cancellation edge; a flag cannot erase recovery or audit (new) | D3 | BP-TENANT-CANCEL-001 | BP-BLUEPRINT-0092-R02-AC-001 | `JEST-CASE backend/src/organization/organization-plan-cancel.helper.spec.ts::BPA-TENANCY-LIFECYCLE D3 BP-BLUEPRINT-0092-R02-AC-001: each allowed and forbidden cancellation edge; a flag cannot erase recovery or audit` |
| US-36.3 BP-BLUEPRINT-0093-R01-AC-001 — cancel service: no cascade deletion; deletion plan keeps partial outcomes (new) | D3 | BP-TENANT-CANCEL-001 | BP-BLUEPRINT-0093-R01-AC-001 | `JEST-CASE backend/src/entitlements/subscription-cancel.helper.spec.ts::BPA-TENANCY-LIFECYCLE D3 BP-BLUEPRINT-0093-R01-AC-001: cancel service: no cascade deletion; deletion plan keeps partial outcomes` |
| US-36.3 BP-TENANT-DELETE-AC-001 — legal holds win; all stores inventoried; partial failure resumes idempotently (new) | D3 | BP-TENANT-DELETE-001 | BP-TENANT-DELETE-AC-001 | `JEST-CASE backend/src/platform/platform-tenant-deletion-plan.service.spec.ts::BPA-TENANCY-LIFECYCLE D3 BP-TENANT-DELETE-AC-001: legal holds win; all stores inventoried; partial failure resumes idempotently` |
| US-36.3 BP-BLUEPRINT-0092-R04-AC-001 — each allowed and forbidden delete edge; a flag cannot erase recovery or audit (new) | D3 | BP-TENANT-DELETE-001 | BP-BLUEPRINT-0092-R04-AC-001 | `JEST-CASE backend/src/platform/platform-tenant-deletion-plan.service.spec.ts::BPA-TENANCY-LIFECYCLE D3 BP-BLUEPRINT-0092-R04-AC-001: each allowed and forbidden delete edge; a flag cannot erase recovery or audit` |
| US-36.3 BP-BLUEPRINT-0093-R02-AC-001 — delete: no cascade from cancel; hold, provider or backup failure keeps partial outcomes (new) | D3 | BP-TENANT-DELETE-001 | BP-BLUEPRINT-0093-R02-AC-001 | `JEST-CASE backend/src/platform/platform-tenant-deletion-plan.service.spec.ts::BPA-TENANCY-LIFECYCLE D3 BP-BLUEPRINT-0093-R02-AC-001: delete: no cascade from cancel; hold, provider or backup failure keeps partial outcomes` |
| US-36.5 BP-TENANT-DOMAIN-VERIFY-AC-001 — stale or replayed proof, swapped tenant or conflicting owner cannot bind a domain (new) | D3 | BP-TENANT-DOMAIN-VERIFY-001 | BP-TENANT-DOMAIN-VERIFY-AC-001 | `JEST-CASE backend/src/platform/platform-tenant-domain.service.spec.ts::BPA-TENANCY-LIFECYCLE D3 BP-TENANT-DOMAIN-VERIFY-AC-001: stale or replayed proof, swapped tenant or conflicting owner cannot bind a domain` |
| US-36.3 BP-TENANT-RESTRICT-AC-001 — restriction stops new dependent effects; security, rights, dispute, export, reconciliation remain (new) | D3 | BP-TENANT-RESTRICT-001 | BP-TENANT-RESTRICT-AC-001 | `JEST-CASE backend/src/organization/organization-billing-recovery.guard.spec.ts::BPA-TENANCY-LIFECYCLE D3 BP-TENANT-RESTRICT-AC-001: restriction stops new dependent effects; security, rights, dispute, export, reconciliation remain` |
| US-36.3 BP-BLUEPRINT-0091-R02-AC-001 — suspend during an initiated provider effect (restrict) (new) | D3 | BP-TENANT-RESTRICT-001 | BP-BLUEPRINT-0091-R02-AC-001 | `JEST-CASE backend/src/organization/organization-billing-recovery.guard.spec.ts::BPA-TENANCY-LIFECYCLE D3 BP-BLUEPRINT-0091-R02-AC-001: suspend during an initiated provider effect (restrict)` |
| US-36.3 BP-BLUEPRINT-0092-R01-AC-001 — each allowed and forbidden restriction edge; restriction can be lifted; a flag cannot erase recovery (new) | D3 | BP-TENANT-RESTRICT-001 | BP-BLUEPRINT-0092-R01-AC-001 | `JEST-CASE backend/src/organization/organization-billing-recovery.guard.spec.ts::BPA-TENANCY-LIFECYCLE D3 BP-BLUEPRINT-0092-R01-AC-001: each allowed and forbidden restriction edge; restriction can be lifted; a flag cannot erase recovery` |
| US-36.5 BP-TENANT-SLUG-CLAIM-AC-001 — concurrent identical claims yield one owner; expiry reconciles; a slug grants no authority (new) | D3 | BP-TENANT-SLUG-CLAIM-001 | BP-TENANT-SLUG-CLAIM-AC-001 | `JEST-CASE backend/src/platform/platform-tenant-slug.service.spec.ts::BPA-TENANCY-LIFECYCLE D3 BP-TENANT-SLUG-CLAIM-AC-001: concurrent identical claims yield one owner; expiry reconciles; a slug grants no authority` |
| US-36.6 BP-BLUEPRINT-0098-AC-001 — two-tenant sibling-leaf acceptance: bootstrap races, revocation, RLS, restore, with failing mutations (new) | D4 | BP-BLUEPRINT-0098-001 | BP-BLUEPRINT-0098-AC-001 | `JEST-CASE backend/src/organization/organization-school-write.service.spec.ts::BPA-TENANCY-LIFECYCLE D4 BP-BLUEPRINT-0098-AC-001: two-tenant sibling-leaf acceptance: bootstrap races, revocation, RLS, restore, with failing mutations` |
| US-36.6 BP-QUOTA-RESERVATION-AC-001 — one remaining unit, two instances: one winner; ambiguous effect retains its reservation (new) | D4 | BP-QUOTA-RESERVATION-001 | BP-QUOTA-RESERVATION-AC-001 | `JEST-CASE backend/src/entitlements/tenant-seat-quota.helper.spec.ts::BPA-TENANCY-LIFECYCLE D4 BP-QUOTA-RESERVATION-AC-001: one remaining unit, two instances: one winner; ambiguous effect retains its reservation` |
| US-36.1 BP-AUTHORITY-AC-001 — each mutable authority condition changed before, between and after an effect (new) | D4 | BP-REVOCATION-001 | BP-AUTHORITY-AC-001 | `JEST-CASE backend/src/entitlements/entitlements.controller.spec.ts::BPA-TENANCY-LIFECYCLE D4 BP-AUTHORITY-AC-001: each mutable authority condition changed before, between and after an effect` |
| US-36.1 BP-BLUEPRINT-0091-R03-AC-001 — suspend during an initiated provider effect keeps least-privilege paths (new) | D4 | BP-REVOCATION-001 | BP-BLUEPRINT-0091-R03-AC-001 | `JEST-CASE backend/src/subscriptions/dunning-tenant-processor.spec.ts::BPA-TENANCY-LIFECYCLE D4 BP-BLUEPRINT-0091-R03-AC-001: suspend during an initiated provider effect keeps least-privilege paths` |
| US-36.1 BP-BLUEPRINT-0096-R01-AC-001 — revoke on instance A; instance B denies new work via durable generation (new) | D4 | BP-REVOCATION-001 | BP-BLUEPRINT-0096-R01-AC-001 | `JEST-CASE backend/src/entitlements/entitlements.controller.spec.ts::BPA-TENANCY-LIFECYCLE D4 BP-BLUEPRINT-0096-R01-AC-001: revoke on instance A; instance B denies new work via durable generation` |
| US-36.1 BP-BLUEPRINT-0097-R01-AC-001 — revoke after capability issue or provider initiation: deny renewal, retain reconciliation (new) | D4 | BP-REVOCATION-001 | BP-BLUEPRINT-0097-R01-AC-001 | `JEST-CASE backend/src/entitlements/entitlements.controller.spec.ts::BPA-TENANCY-LIFECYCLE D4 BP-BLUEPRINT-0097-R01-AC-001: revoke after capability issue or provider initiation: deny renewal, retain reconciliation` |
| US-36.1 BP-BLUEPRINT-0139-R01-AC-001 — revoke between queueing and initiation denies; after initiation preserves reconciliation (new) | D4 | BP-REVOCATION-001 | BP-BLUEPRINT-0139-R01-AC-001 | `JEST-CASE backend/src/entitlements/entitlements-quota.service.spec.ts::BPA-TENANCY-LIFECYCLE D4 BP-BLUEPRINT-0139-R01-AC-001: revoke between queueing and initiation denies; after initiation preserves reconciliation` |
| US-36.1 BP-BLUEPRINT-0155-R02-AC-001 — stolen handle, fixation, clock expiry, stale instance, offline replay and narrowing are denied (new) | D4 | BP-REVOCATION-001 | BP-BLUEPRINT-0155-R02-AC-001 | `JEST-CASE backend/src/entitlements/entitlements.controller.spec.ts::BPA-TENANCY-LIFECYCLE D4 BP-BLUEPRINT-0155-R02-AC-001: stolen handle, fixation, clock expiry, stale instance, offline replay and narrowing are denied` |
| US-36.1 BP-BLUEPRINT-0266-R01-AC-001 — revoking profile, subscription and role after initiation denies new payments, allows reconciliation (new) | D4 | BP-REVOCATION-001 | BP-BLUEPRINT-0266-R01-AC-001 | `JEST-CASE backend/src/organization/organization-billing-write.service.spec.ts::BPA-TENANCY-LIFECYCLE D4 BP-BLUEPRINT-0266-R01-AC-001: revoking profile, subscription and role after initiation denies new payments, allows reconciliation` |
| US-36.2 BP-SAAS-ACTIVATE-AC-001 — client request, invoice or provider acceptance alone cannot activate; replay reconciles one subscription (new) | D4 | BP-SAAS-ACTIVATE-001 | BP-SAAS-ACTIVATE-AC-001 | `JEST-CASE backend/src/entitlements/entitlements.controller.spec.ts::BPA-TENANCY-LIFECYCLE D4 BP-SAAS-ACTIVATE-AC-001: client request, invoice or provider acceptance alone cannot activate; replay reconciles one subscription` |
| US-36.2 BP-BLUEPRINT-0086-R03-AC-001 — no approved offer: no free plan, trial duration or feature activation (activate) (new) | D4 | BP-SAAS-ACTIVATE-001 | BP-BLUEPRINT-0086-R03-AC-001 | `JEST-CASE backend/src/organization/organization-plan-checkout.service.spec.ts::BPA-TENANCY-LIFECYCLE D4 BP-BLUEPRINT-0086-R03-AC-001: no approved offer: no free plan, trial duration or feature activation (activate)` |
| US-36.2 BP-BLUEPRINT-0106-R01-AC-001 — client plan request and provider prompt alone cannot activate a subscription (new) | D4 | BP-SAAS-ACTIVATE-001 | BP-BLUEPRINT-0106-R01-AC-001 | `JEST-CASE backend/src/organization/organization-plan-checkout.service.spec.ts::BPA-TENANCY-LIFECYCLE D4 BP-BLUEPRINT-0106-R01-AC-001: client plan request and provider prompt alone cannot activate a subscription` |
| US-36.2 BP-BLUEPRINT-0468-R03-AC-001 — selecting a plan or trial in the UI grants no entitlement while unapproved (activate) (new) | D4 | BP-SAAS-ACTIVATE-001 | BP-BLUEPRINT-0468-R03-AC-001 | `JEST-CASE backend/src/entitlements/entitlements.controller.spec.ts::BPA-TENANCY-LIFECYCLE D4 BP-BLUEPRINT-0468-R03-AC-001: selecting a plan or trial in the UI grants no entitlement while unapproved (activate)` |
| US-36.2 BP-SAAS-CATALOG-AC-001 — stale, wrong-country, expired or manipulated offers never become terms; absence is unavailable (new) | D4 | BP-SAAS-CATALOG-001 | BP-SAAS-CATALOG-AC-001 | `JEST-CASE backend/src/entitlements/plan-templates.controller.spec.ts::BPA-TENANCY-LIFECYCLE D4 BP-SAAS-CATALOG-AC-001: stale, wrong-country, expired or manipulated offers never become terms; absence is unavailable` |
| US-36.2 BP-BLUEPRINT-0086-R01-AC-001 — no approved offer: no free plan, trial duration or feature activation (catalogue) (new) | D4 | BP-SAAS-CATALOG-001 | BP-BLUEPRINT-0086-R01-AC-001 | `JEST-CASE backend/src/entitlements/plan-templates.controller.spec.ts::BPA-TENANCY-LIFECYCLE D4 BP-BLUEPRINT-0086-R01-AC-001: no approved offer: no free plan, trial duration or feature activation (catalogue)` |
| US-36.2 BP-BLUEPRINT-0468-R01-AC-001 — selecting a plan or trial in the UI grants no entitlement while unapproved (catalogue) (new) | D4 | BP-SAAS-CATALOG-001 | BP-BLUEPRINT-0468-R01-AC-001 | `JEST-CASE backend/src/entitlements/plan-templates.controller.spec.ts::BPA-TENANCY-LIFECYCLE D4 BP-BLUEPRINT-0468-R01-AC-001: selecting a plan or trial in the UI grants no entitlement while unapproved (catalogue)` |
| US-36.3 BP-SAAS-SUSPEND-AC-001 — suspension stops only mapped operations; retained paths stay available (new) | D4 | BP-SAAS-SUSPEND-001 | BP-SAAS-SUSPEND-AC-001 | `JEST-CASE backend/src/subscriptions/dunning-tenant-processor.spec.ts::BPA-TENANCY-LIFECYCLE D4 BP-SAAS-SUSPEND-AC-001: suspension stops only mapped operations; retained paths stay available` |
| US-36.3 BP-BLUEPRINT-0091-R01-AC-001 — suspend during an initiated provider effect (suspend) (new) | D4 | BP-SAAS-SUSPEND-001 | BP-BLUEPRINT-0091-R01-AC-001 | `JEST-CASE backend/src/subscriptions/dunning-tenant-processor.spec.ts::BPA-TENANCY-LIFECYCLE D4 BP-BLUEPRINT-0091-R01-AC-001: suspend during an initiated provider effect (suspend)` |
| US-36.2 BP-SAAS-TRIAL-AC-001 — duplicate start, eligibility, skew, cancellation and expiry cannot extend or silently convert a trial (new) | D4 | BP-SAAS-TRIAL-001 | BP-SAAS-TRIAL-AC-001 | `JEST-CASE backend/src/subscriptions/subscription.service.spec.ts::BPA-TENANCY-LIFECYCLE D4 BP-SAAS-TRIAL-AC-001: duplicate start, eligibility, skew, cancellation and expiry cannot extend or silently convert a trial` |
| US-36.2 BP-BLUEPRINT-0086-R02-AC-001 — no approved offer: no free plan, trial duration or feature activation (trial) (new) | D4 | BP-SAAS-TRIAL-001 | BP-BLUEPRINT-0086-R02-AC-001 | `JEST-CASE backend/src/subscriptions/subscription.service.spec.ts::BPA-TENANCY-LIFECYCLE D4 BP-BLUEPRINT-0086-R02-AC-001: no approved offer: no free plan, trial duration or feature activation (trial)` |
| US-36.2 BP-BLUEPRINT-0106-R02-AC-001 — client plan request and provider prompt cannot start or convert a trial (new) | D4 | BP-SAAS-TRIAL-001 | BP-BLUEPRINT-0106-R02-AC-001 | `JEST-CASE backend/src/subscriptions/subscription.service.spec.ts::BPA-TENANCY-LIFECYCLE D4 BP-BLUEPRINT-0106-R02-AC-001: client plan request and provider prompt cannot start or convert a trial` |
| US-36.2 BP-BLUEPRINT-0468-R02-AC-001 — selecting a plan or trial in the UI grants no entitlement while unapproved (trial) (new) | D4 | BP-SAAS-TRIAL-001 | BP-BLUEPRINT-0468-R02-AC-001 | `JEST-CASE backend/src/subscriptions/subscription.service.spec.ts::BPA-TENANCY-LIFECYCLE D4 BP-BLUEPRINT-0468-R02-AC-001: selecting a plan or trial in the UI grants no entitlement while unapproved (trial)` |
| US-36.4 BP-SCHOOL-ARCHIVE-AC-001 — archive blocks only specified new operations and preserves history (new) | D4 | BP-SCHOOL-ARCHIVE-001 | BP-SCHOOL-ARCHIVE-AC-001 | `JEST-CASE backend/src/organization/organization-school.controller.spec.ts::BPA-TENANCY-LIFECYCLE D4 BP-SCHOOL-ARCHIVE-AC-001: archive blocks only specified new operations and preserves history` |
| US-36.4 BP-SCHOOL-CREATE-AC-001 — atomic leaf/profile pair; one pair under concurrency; cross-tenant parent refused (new) | D4 | BP-SCHOOL-CREATE-001 | BP-SCHOOL-CREATE-AC-001 | `JEST-CASE backend/src/organization/organization-school-write.service.spec.ts::BPA-TENANCY-LIFECYCLE D4 BP-SCHOOL-CREATE-AC-001: atomic leaf/profile pair; one pair under concurrency; cross-tenant parent refused` |
| US-36.4 BP-SCHOOL-MOVE-AC-001 — cross-tenant or source-only move refused; history attributable (new) | D4 | BP-SCHOOL-MOVE-001 | BP-SCHOOL-MOVE-AC-001 | `JEST-CASE backend/src/organization/organization-school.controller.spec.ts::BPA-TENANCY-LIFECYCLE D4 BP-SCHOOL-MOVE-AC-001: cross-tenant or source-only move refused; history attributable` |
| US-36.4 BP-SCHOOL-RENAME-AC-001 — rename preserves identity and references; replay returns the same version (new) | D4 | BP-SCHOOL-RENAME-001 | BP-SCHOOL-RENAME-AC-001 | `JEST-CASE backend/src/organization/organization-school.controller.spec.ts::BPA-TENANCY-LIFECYCLE D4 BP-SCHOOL-RENAME-AC-001: rename preserves identity and references; replay returns the same version` |
| US-36.4 BP-STAFF-SCHOOL-TRANSFER-AC-001 — source-only or destination-only authority cannot transfer; concurrency yields one transition (new) | D4 | BP-STAFF-SCHOOL-TRANSFER-001 | BP-STAFF-SCHOOL-TRANSFER-AC-001 | `JEST-CASE backend/src/organization/organization-transfer-write.service.spec.ts::BPA-TENANCY-LIFECYCLE D4 BP-STAFF-SCHOOL-TRANSFER-AC-001: source-only or destination-only authority cannot transfer; concurrency yields one transition` |
| US-36.3 BP-TENANT-CANCEL-AC-001 — notice, effective time, provider stop, retained access and reactivation match policy under replay (new) | D4 | BP-TENANT-CANCEL-001 | BP-TENANT-CANCEL-AC-001 | `JEST-CASE backend/src/organization/organization-plan-cancel.helper.spec.ts::BPA-TENANCY-LIFECYCLE D4 BP-TENANT-CANCEL-AC-001: notice, effective time, provider stop, retained access and reactivation match policy under replay` |
| US-36.3 BP-BLUEPRINT-0092-R02-AC-001 — each allowed and forbidden cancellation edge; a flag cannot erase recovery or audit (new) | D4 | BP-TENANT-CANCEL-001 | BP-BLUEPRINT-0092-R02-AC-001 | `JEST-CASE backend/src/organization/organization-plan-cancel.helper.spec.ts::BPA-TENANCY-LIFECYCLE D4 BP-BLUEPRINT-0092-R02-AC-001: each allowed and forbidden cancellation edge; a flag cannot erase recovery or audit` |
| US-36.3 BP-BLUEPRINT-0093-R01-AC-001 — cancel service: no cascade deletion; deletion plan keeps partial outcomes (new) | D4 | BP-TENANT-CANCEL-001 | BP-BLUEPRINT-0093-R01-AC-001 | `JEST-CASE backend/src/organization/organization-plan-cancel.helper.spec.ts::BPA-TENANCY-LIFECYCLE D4 BP-BLUEPRINT-0093-R01-AC-001: cancel service: no cascade deletion; deletion plan keeps partial outcomes` |
| US-36.3 BP-TENANT-DELETE-AC-001 — legal holds win; all stores inventoried; partial failure resumes idempotently (new) | D4 | BP-TENANT-DELETE-001 | BP-TENANT-DELETE-AC-001 | `JEST-CASE backend/src/organization/organization-billing-recovery.guard.spec.ts::BPA-TENANCY-LIFECYCLE D4 BP-TENANT-DELETE-AC-001: legal holds win; all stores inventoried; partial failure resumes idempotently` |
| US-36.3 BP-BLUEPRINT-0092-R04-AC-001 — each allowed and forbidden delete edge; a flag cannot erase recovery or audit (new) | D4 | BP-TENANT-DELETE-001 | BP-BLUEPRINT-0092-R04-AC-001 | `JEST-CASE backend/src/organization/organization-billing-recovery.guard.spec.ts::BPA-TENANCY-LIFECYCLE D4 BP-BLUEPRINT-0092-R04-AC-001: each allowed and forbidden delete edge; a flag cannot erase recovery or audit` |
| US-36.3 BP-BLUEPRINT-0093-R02-AC-001 — delete: no cascade from cancel; hold, provider or backup failure keeps partial outcomes (new) | D4 | BP-TENANT-DELETE-001 | BP-BLUEPRINT-0093-R02-AC-001 | `JEST-CASE backend/src/organization/organization-billing-recovery.guard.spec.ts::BPA-TENANCY-LIFECYCLE D4 BP-BLUEPRINT-0093-R02-AC-001: delete: no cascade from cancel; hold, provider or backup failure keeps partial outcomes` |
| US-36.5 BP-TENANT-DOMAIN-VERIFY-AC-001 — stale or replayed proof, swapped tenant or conflicting owner cannot bind a domain (new) | D4 | BP-TENANT-DOMAIN-VERIFY-001 | BP-TENANT-DOMAIN-VERIFY-AC-001 | `JEST-CASE backend/src/organization/organization-config.controller.spec.ts::BPA-TENANCY-LIFECYCLE D4 BP-TENANT-DOMAIN-VERIFY-AC-001: stale or replayed proof, swapped tenant or conflicting owner cannot bind a domain` |
| US-36.3 BP-TENANT-RESTRICT-AC-001 — restriction stops new dependent effects; security, rights, dispute, export, reconciliation remain (new) | D4 | BP-TENANT-RESTRICT-001 | BP-TENANT-RESTRICT-AC-001 | `JEST-CASE backend/src/organization/organization-billing-read.controller.spec.ts::BPA-TENANCY-LIFECYCLE D4 BP-TENANT-RESTRICT-AC-001: restriction stops new dependent effects; security, rights, dispute, export, reconciliation remain` |
| US-36.3 BP-BLUEPRINT-0091-R02-AC-001 — suspend during an initiated provider effect (restrict) (new) | D4 | BP-TENANT-RESTRICT-001 | BP-BLUEPRINT-0091-R02-AC-001 | `JEST-CASE backend/src/organization/organization-billing-read.controller.spec.ts::BPA-TENANCY-LIFECYCLE D4 BP-BLUEPRINT-0091-R02-AC-001: suspend during an initiated provider effect (restrict)` |
| US-36.3 BP-BLUEPRINT-0092-R01-AC-001 — each allowed and forbidden restriction edge; restriction can be lifted; a flag cannot erase recovery (new) | D4 | BP-TENANT-RESTRICT-001 | BP-BLUEPRINT-0092-R01-AC-001 | `JEST-CASE backend/src/organization/organization-billing-read.controller.spec.ts::BPA-TENANCY-LIFECYCLE D4 BP-BLUEPRINT-0092-R01-AC-001: each allowed and forbidden restriction edge; restriction can be lifted; a flag cannot erase recovery` |
| US-36.5 BP-TENANT-SLUG-CLAIM-AC-001 — concurrent identical claims yield one owner; expiry reconciles; a slug grants no authority (new) | D4 | BP-TENANT-SLUG-CLAIM-001 | BP-TENANT-SLUG-CLAIM-AC-001 | `JEST-CASE backend/src/organization/organization-init.service.spec.ts::BPA-TENANCY-LIFECYCLE D4 BP-TENANT-SLUG-CLAIM-AC-001: concurrent identical claims yield one owner; expiry reconciles; a slug grants no authority` |
| US-36.6 BP-BLUEPRINT-0098-AC-001 — two-tenant sibling-leaf acceptance: bootstrap races, revocation, RLS, restore, with failing mutations (new) | D5 | BP-BLUEPRINT-0098-001 | BP-BLUEPRINT-0098-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-acceptance.spec.ts::BPA-TENANCY-LIFECYCLE D5 BP-BLUEPRINT-0098-AC-001: two-tenant sibling-leaf acceptance: bootstrap races, revocation, RLS, restore, with failing mutations` |
| US-36.6 BP-QUOTA-RESERVATION-AC-001 — one remaining unit, two instances: one winner; ambiguous effect retains its reservation (new) | D5 | BP-QUOTA-RESERVATION-001 | BP-QUOTA-RESERVATION-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-acceptance.spec.ts::BPA-TENANCY-LIFECYCLE D5 BP-QUOTA-RESERVATION-AC-001: one remaining unit, two instances: one winner; ambiguous effect retains its reservation` |
| US-36.1 BP-AUTHORITY-AC-001 — each mutable authority condition changed before, between and after an effect (new) | D5 | BP-REVOCATION-001 | BP-AUTHORITY-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-acceptance.spec.ts::BPA-TENANCY-LIFECYCLE D5 BP-AUTHORITY-AC-001: each mutable authority condition changed before, between and after an effect` |
| US-36.1 BP-BLUEPRINT-0091-R03-AC-001 — suspend during an initiated provider effect keeps least-privilege paths (new) | D5 | BP-REVOCATION-001 | BP-BLUEPRINT-0091-R03-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-acceptance.spec.ts::BPA-TENANCY-LIFECYCLE D5 BP-BLUEPRINT-0091-R03-AC-001: suspend during an initiated provider effect keeps least-privilege paths` |
| US-36.1 BP-BLUEPRINT-0096-R01-AC-001 — revoke on instance A; instance B denies new work via durable generation (new) | D5 | BP-REVOCATION-001 | BP-BLUEPRINT-0096-R01-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-acceptance.spec.ts::BPA-TENANCY-LIFECYCLE D5 BP-BLUEPRINT-0096-R01-AC-001: revoke on instance A; instance B denies new work via durable generation` |
| US-36.1 BP-BLUEPRINT-0097-R01-AC-001 — revoke after capability issue or provider initiation: deny renewal, retain reconciliation (new) | D5 | BP-REVOCATION-001 | BP-BLUEPRINT-0097-R01-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-acceptance.spec.ts::BPA-TENANCY-LIFECYCLE D5 BP-BLUEPRINT-0097-R01-AC-001: revoke after capability issue or provider initiation: deny renewal, retain reconciliation` |
| US-36.1 BP-BLUEPRINT-0139-R01-AC-001 — revoke between queueing and initiation denies; after initiation preserves reconciliation (new) | D5 | BP-REVOCATION-001 | BP-BLUEPRINT-0139-R01-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-acceptance.spec.ts::BPA-TENANCY-LIFECYCLE D5 BP-BLUEPRINT-0139-R01-AC-001: revoke between queueing and initiation denies; after initiation preserves reconciliation` |
| US-36.1 BP-BLUEPRINT-0155-R02-AC-001 — stolen handle, fixation, clock expiry, stale instance, offline replay and narrowing are denied (new) | D5 | BP-REVOCATION-001 | BP-BLUEPRINT-0155-R02-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-acceptance.spec.ts::BPA-TENANCY-LIFECYCLE D5 BP-BLUEPRINT-0155-R02-AC-001: stolen handle, fixation, clock expiry, stale instance, offline replay and narrowing are denied` |
| US-36.1 BP-BLUEPRINT-0266-R01-AC-001 — revoking profile, subscription and role after initiation denies new payments, allows reconciliation (new) | D5 | BP-REVOCATION-001 | BP-BLUEPRINT-0266-R01-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-acceptance.spec.ts::BPA-TENANCY-LIFECYCLE D5 BP-BLUEPRINT-0266-R01-AC-001: revoking profile, subscription and role after initiation denies new payments, allows reconciliation` |
| US-36.2 BP-SAAS-ACTIVATE-AC-001 — client request, invoice or provider acceptance alone cannot activate; replay reconciles one subscription (new) | D5 | BP-SAAS-ACTIVATE-001 | BP-SAAS-ACTIVATE-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-acceptance.spec.ts::BPA-TENANCY-LIFECYCLE D5 BP-SAAS-ACTIVATE-AC-001: client request, invoice or provider acceptance alone cannot activate; replay reconciles one subscription` |
| US-36.2 BP-BLUEPRINT-0086-R03-AC-001 — no approved offer: no free plan, trial duration or feature activation (activate) (new) | D5 | BP-SAAS-ACTIVATE-001 | BP-BLUEPRINT-0086-R03-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-acceptance.spec.ts::BPA-TENANCY-LIFECYCLE D5 BP-BLUEPRINT-0086-R03-AC-001: no approved offer: no free plan, trial duration or feature activation (activate)` |
| US-36.2 BP-BLUEPRINT-0106-R01-AC-001 — client plan request and provider prompt alone cannot activate a subscription (new) | D5 | BP-SAAS-ACTIVATE-001 | BP-BLUEPRINT-0106-R01-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-acceptance.spec.ts::BPA-TENANCY-LIFECYCLE D5 BP-BLUEPRINT-0106-R01-AC-001: client plan request and provider prompt alone cannot activate a subscription` |
| US-36.2 BP-BLUEPRINT-0468-R03-AC-001 — selecting a plan or trial in the UI grants no entitlement while unapproved (activate) (new) | D5 | BP-SAAS-ACTIVATE-001 | BP-BLUEPRINT-0468-R03-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-acceptance.spec.ts::BPA-TENANCY-LIFECYCLE D5 BP-BLUEPRINT-0468-R03-AC-001: selecting a plan or trial in the UI grants no entitlement while unapproved (activate)` |
| US-36.2 BP-SAAS-CATALOG-AC-001 — stale, wrong-country, expired or manipulated offers never become terms; absence is unavailable (new) | D5 | BP-SAAS-CATALOG-001 | BP-SAAS-CATALOG-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-acceptance.spec.ts::BPA-TENANCY-LIFECYCLE D5 BP-SAAS-CATALOG-AC-001: stale, wrong-country, expired or manipulated offers never become terms; absence is unavailable` |
| US-36.2 BP-BLUEPRINT-0086-R01-AC-001 — no approved offer: no free plan, trial duration or feature activation (catalogue) (new) | D5 | BP-SAAS-CATALOG-001 | BP-BLUEPRINT-0086-R01-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-acceptance.spec.ts::BPA-TENANCY-LIFECYCLE D5 BP-BLUEPRINT-0086-R01-AC-001: no approved offer: no free plan, trial duration or feature activation (catalogue)` |
| US-36.2 BP-BLUEPRINT-0468-R01-AC-001 — selecting a plan or trial in the UI grants no entitlement while unapproved (catalogue) (new) | D5 | BP-SAAS-CATALOG-001 | BP-BLUEPRINT-0468-R01-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-acceptance.spec.ts::BPA-TENANCY-LIFECYCLE D5 BP-BLUEPRINT-0468-R01-AC-001: selecting a plan or trial in the UI grants no entitlement while unapproved (catalogue)` |
| US-36.3 BP-SAAS-SUSPEND-AC-001 — suspension stops only mapped operations; retained paths stay available (new) | D5 | BP-SAAS-SUSPEND-001 | BP-SAAS-SUSPEND-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-acceptance.spec.ts::BPA-TENANCY-LIFECYCLE D5 BP-SAAS-SUSPEND-AC-001: suspension stops only mapped operations; retained paths stay available` |
| US-36.3 BP-BLUEPRINT-0091-R01-AC-001 — suspend during an initiated provider effect (suspend) (new) | D5 | BP-SAAS-SUSPEND-001 | BP-BLUEPRINT-0091-R01-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-acceptance.spec.ts::BPA-TENANCY-LIFECYCLE D5 BP-BLUEPRINT-0091-R01-AC-001: suspend during an initiated provider effect (suspend)` |
| US-36.2 BP-SAAS-TRIAL-AC-001 — duplicate start, eligibility, skew, cancellation and expiry cannot extend or silently convert a trial (new) | D5 | BP-SAAS-TRIAL-001 | BP-SAAS-TRIAL-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-acceptance.spec.ts::BPA-TENANCY-LIFECYCLE D5 BP-SAAS-TRIAL-AC-001: duplicate start, eligibility, skew, cancellation and expiry cannot extend or silently convert a trial` |
| US-36.2 BP-BLUEPRINT-0086-R02-AC-001 — no approved offer: no free plan, trial duration or feature activation (trial) (new) | D5 | BP-SAAS-TRIAL-001 | BP-BLUEPRINT-0086-R02-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-acceptance.spec.ts::BPA-TENANCY-LIFECYCLE D5 BP-BLUEPRINT-0086-R02-AC-001: no approved offer: no free plan, trial duration or feature activation (trial)` |
| US-36.2 BP-BLUEPRINT-0106-R02-AC-001 — client plan request and provider prompt cannot start or convert a trial (new) | D5 | BP-SAAS-TRIAL-001 | BP-BLUEPRINT-0106-R02-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-acceptance.spec.ts::BPA-TENANCY-LIFECYCLE D5 BP-BLUEPRINT-0106-R02-AC-001: client plan request and provider prompt cannot start or convert a trial` |
| US-36.2 BP-BLUEPRINT-0468-R02-AC-001 — selecting a plan or trial in the UI grants no entitlement while unapproved (trial) (new) | D5 | BP-SAAS-TRIAL-001 | BP-BLUEPRINT-0468-R02-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-acceptance.spec.ts::BPA-TENANCY-LIFECYCLE D5 BP-BLUEPRINT-0468-R02-AC-001: selecting a plan or trial in the UI grants no entitlement while unapproved (trial)` |
| US-36.4 BP-SCHOOL-ARCHIVE-AC-001 — archive blocks only specified new operations and preserves history (new) | D5 | BP-SCHOOL-ARCHIVE-001 | BP-SCHOOL-ARCHIVE-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-acceptance.spec.ts::BPA-TENANCY-LIFECYCLE D5 BP-SCHOOL-ARCHIVE-AC-001: archive blocks only specified new operations and preserves history` |
| US-36.4 BP-SCHOOL-CREATE-AC-001 — atomic leaf/profile pair; one pair under concurrency; cross-tenant parent refused (new) | D5 | BP-SCHOOL-CREATE-001 | BP-SCHOOL-CREATE-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-acceptance.spec.ts::BPA-TENANCY-LIFECYCLE D5 BP-SCHOOL-CREATE-AC-001: atomic leaf/profile pair; one pair under concurrency; cross-tenant parent refused` |
| US-36.4 BP-SCHOOL-MOVE-AC-001 — cross-tenant or source-only move refused; history attributable (new) | D5 | BP-SCHOOL-MOVE-001 | BP-SCHOOL-MOVE-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-acceptance.spec.ts::BPA-TENANCY-LIFECYCLE D5 BP-SCHOOL-MOVE-AC-001: cross-tenant or source-only move refused; history attributable` |
| US-36.4 BP-SCHOOL-RENAME-AC-001 — rename preserves identity and references; replay returns the same version (new) | D5 | BP-SCHOOL-RENAME-001 | BP-SCHOOL-RENAME-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-acceptance.spec.ts::BPA-TENANCY-LIFECYCLE D5 BP-SCHOOL-RENAME-AC-001: rename preserves identity and references; replay returns the same version` |
| US-36.4 BP-STAFF-SCHOOL-TRANSFER-AC-001 — source-only or destination-only authority cannot transfer; concurrency yields one transition (new) | D5 | BP-STAFF-SCHOOL-TRANSFER-001 | BP-STAFF-SCHOOL-TRANSFER-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-acceptance.spec.ts::BPA-TENANCY-LIFECYCLE D5 BP-STAFF-SCHOOL-TRANSFER-AC-001: source-only or destination-only authority cannot transfer; concurrency yields one transition` |
| US-36.3 BP-TENANT-CANCEL-AC-001 — notice, effective time, provider stop, retained access and reactivation match policy under replay (new) | D5 | BP-TENANT-CANCEL-001 | BP-TENANT-CANCEL-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-acceptance.spec.ts::BPA-TENANCY-LIFECYCLE D5 BP-TENANT-CANCEL-AC-001: notice, effective time, provider stop, retained access and reactivation match policy under replay` |
| US-36.3 BP-BLUEPRINT-0092-R02-AC-001 — each allowed and forbidden cancellation edge; a flag cannot erase recovery or audit (new) | D5 | BP-TENANT-CANCEL-001 | BP-BLUEPRINT-0092-R02-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-acceptance.spec.ts::BPA-TENANCY-LIFECYCLE D5 BP-BLUEPRINT-0092-R02-AC-001: each allowed and forbidden cancellation edge; a flag cannot erase recovery or audit` |
| US-36.3 BP-BLUEPRINT-0093-R01-AC-001 — cancel service: no cascade deletion; deletion plan keeps partial outcomes (new) | D5 | BP-TENANT-CANCEL-001 | BP-BLUEPRINT-0093-R01-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-acceptance.spec.ts::BPA-TENANCY-LIFECYCLE D5 BP-BLUEPRINT-0093-R01-AC-001: cancel service: no cascade deletion; deletion plan keeps partial outcomes` |
| US-36.3 BP-TENANT-DELETE-AC-001 — legal holds win; all stores inventoried; partial failure resumes idempotently (new) | D5 | BP-TENANT-DELETE-001 | BP-TENANT-DELETE-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-acceptance.spec.ts::BPA-TENANCY-LIFECYCLE D5 BP-TENANT-DELETE-AC-001: legal holds win; all stores inventoried; partial failure resumes idempotently` |
| US-36.3 BP-BLUEPRINT-0092-R04-AC-001 — each allowed and forbidden delete edge; a flag cannot erase recovery or audit (new) | D5 | BP-TENANT-DELETE-001 | BP-BLUEPRINT-0092-R04-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-acceptance.spec.ts::BPA-TENANCY-LIFECYCLE D5 BP-BLUEPRINT-0092-R04-AC-001: each allowed and forbidden delete edge; a flag cannot erase recovery or audit` |
| US-36.3 BP-BLUEPRINT-0093-R02-AC-001 — delete: no cascade from cancel; hold, provider or backup failure keeps partial outcomes (new) | D5 | BP-TENANT-DELETE-001 | BP-BLUEPRINT-0093-R02-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-acceptance.spec.ts::BPA-TENANCY-LIFECYCLE D5 BP-BLUEPRINT-0093-R02-AC-001: delete: no cascade from cancel; hold, provider or backup failure keeps partial outcomes` |
| US-36.5 BP-TENANT-DOMAIN-VERIFY-AC-001 — stale or replayed proof, swapped tenant or conflicting owner cannot bind a domain (new) | D5 | BP-TENANT-DOMAIN-VERIFY-001 | BP-TENANT-DOMAIN-VERIFY-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-acceptance.spec.ts::BPA-TENANCY-LIFECYCLE D5 BP-TENANT-DOMAIN-VERIFY-AC-001: stale or replayed proof, swapped tenant or conflicting owner cannot bind a domain` |
| US-36.3 BP-TENANT-RESTRICT-AC-001 — restriction stops new dependent effects; security, rights, dispute, export, reconciliation remain (new) | D5 | BP-TENANT-RESTRICT-001 | BP-TENANT-RESTRICT-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-acceptance.spec.ts::BPA-TENANCY-LIFECYCLE D5 BP-TENANT-RESTRICT-AC-001: restriction stops new dependent effects; security, rights, dispute, export, reconciliation remain` |
| US-36.3 BP-BLUEPRINT-0091-R02-AC-001 — suspend during an initiated provider effect (restrict) (new) | D5 | BP-TENANT-RESTRICT-001 | BP-BLUEPRINT-0091-R02-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-acceptance.spec.ts::BPA-TENANCY-LIFECYCLE D5 BP-BLUEPRINT-0091-R02-AC-001: suspend during an initiated provider effect (restrict)` |
| US-36.3 BP-BLUEPRINT-0092-R01-AC-001 — each allowed and forbidden restriction edge; restriction can be lifted; a flag cannot erase recovery (new) | D5 | BP-TENANT-RESTRICT-001 | BP-BLUEPRINT-0092-R01-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-acceptance.spec.ts::BPA-TENANCY-LIFECYCLE D5 BP-BLUEPRINT-0092-R01-AC-001: each allowed and forbidden restriction edge; restriction can be lifted; a flag cannot erase recovery` |
| US-36.5 BP-TENANT-SLUG-CLAIM-AC-001 — concurrent identical claims yield one owner; expiry reconciles; a slug grants no authority (new) | D5 | BP-TENANT-SLUG-CLAIM-001 | BP-TENANT-SLUG-CLAIM-AC-001 | `JEST-CASE backend/src/common/graph-tenancy-lifecycle-acceptance.spec.ts::BPA-TENANCY-LIFECYCLE D5 BP-TENANT-SLUG-CLAIM-AC-001: concurrent identical claims yield one owner; expiry reconciles; a slug grants no authority` |

**Anchor scope notes.** Rule for every feature in this batch: an anchor case proves the facet of its criterion that lives at the surface of its spec file, and is written RED first under its quoted full name with assertions on that facet only; the facets it cannot reach are carried by the D2 policy-helper case (pure verdict), a D3 script, Dart or Vitest case, or a Definition of Done item, never by a vacuous or renamed backend case. Here every D3/D4 anchor is a backend case, which is the right surface for the lifecycle rules; where a criterion names RLS, restore isolation, concurrency or two instances (BP-BLUEPRINT-0098-AC-001, BP-QUOTA-RESERVATION-AC-001, BP-BLUEPRINT-0096-R01-AC-001, BP-SCHOOL-CREATE-AC-001) the case must run on the real PostgreSQL harness of the canonical backend battery with two tenants and two sibling leaves, not on mocked Prisma. D4 controller anchors prove guard wiring, DTO validation and the typed error for the same rule at the HTTP boundary; the session-level facets of BP-BLUEPRINT-0155-R02-AC-001 are bounded as stated under Coverage boundaries above. Portal billing and school screens are covered by their own features; no anchor here claims UI behaviour.

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file):

```text
Implement Feature 36 (Tenancy Lifecycle: Provisioning Terms, Restriction, Cancellation, Deletion and Revocation) from @features/feature-36-tenancy-lifecycle.md on branch `feature/36-tenancy-lifecycle`.

Work the graph tasks in order: PRODUCT-D2-BPA-TENANCY-LIFECYCLE (policy-input and target-contract boundary, non-activating), then D3 (the server or client
trust/data primitive), D4 (the joined journey across admitted surfaces), D5 (adverse, mutation and mixed-version acceptance). D1 is this
specification and creates no approval. For every task, take its ac_map rows from the Test Coverage Map; write each quoted anchor case RED
first, then the minimum code that turns it green, and never rename an anchor.
Layer order: migration (supabase/migrations only) -> backend DTO/service/guard (NestJS, class-validator, Swagger) -> regenerate OpenAPI and
both client projections -> portal (MUI v7 only) -> native (Flutter Material 3/Cupertino, no WebView) where the feature lists a native screen.
Every query predicates tenant plus the applicable school/resource scope on the backend path; client guards are presentation only.
Honour the profile: FIRST_SCHOOL_PORTAL_V1 is portal-only and online-only; a row that profile does not enable ships disabled and denied at the
server, and no route, navigation item or SDK operation advertises it.
Run the canonical verification (docker info first, then node scripts/canonical-backend-verification.mjs run, then check) and bash scripts/ci-local-gates.sh.
Do not implement behavior that is not in this spec. Where this spec says OPEN, stop and record the owning decision instead of choosing.
```

**Reference updates for this feature:** `docs/architecture/MULTI_TENANCY.md`, `docs/architecture/RBAC.md`, `docs/architecture/ADR/ADR-006-SCHOOL-AUTHORIZATION-SCOPE.md`, `docs/product/owner-decisions/OWNER-COMMERCIAL-001.md`, `docs/architecture/specs/SECURITY_SPEC.md`, `docs/product/PRODUCT_SPEC.md`

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPA-TENANCY-LIFECYCLE.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPA-TENANCY-LIFECYCLE`: `backend/src/platform/platform-tenant-deletion-plan.service.ts`, `backend/src/platform/platform-tenant-domain.service.ts`, `backend/src/platform/platform-tenant-slug.service.ts`, `backend/src/entitlements/tenancy-lifecycle.controller.ts`, `backend/src/entitlements/tenancy-lifecycle.helper.ts`, `backend/src/entitlements/dto/tenancy-lifecycle.dto.ts`

---

## Definition of Done

- [ ] every anchor implemented and passing in its canonical check
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated
- [ ] isolation / authorization negative tests pass
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] client-sourced activation, trial and free-plan paths removed or denied, proved by mutation of the activation guard
- [ ] authority generation rehearsed across two instances (revoke on A, deny on B)
- [ ] restriction then lift rehearsed with zero record loss; deletion dry-run only (disabled at launch)
- [ ] `bash scripts/ci-local-gates.sh` green and the canonical backend receipt `check` current for the exact tree; OpenAPI freshness gates [25]-[27] green after the new lifecycle routes
- [ ] every operation in API Requirements (including archive, offer catalogue with distinct approver, suspension, trial, slug/domain transitions and lifecycle timeline) has happy, denial (404 cross-tenant), replay and pagination tests; rename can never archive
- [ ] `revocation_stale_generation_admitted_total` stays 0 under the two-instance revocation test; every `BP-GLOBAL-AC` A cell has evidence
- [ ] all 34 functional requirements (FR-001..FR-034) and all Success Criteria (SC-001..SC-006) satisfied
- [ ] Test Coverage Map complete: 38 requirement/criterion rows x 5 graph tasks = 190 anchors, none renamed

---

## Out of Scope

- Tenant provisioning itself (BP-TENANT-PROVISION-001) and the bootstrap owner journey.
- Payment provider collection, invoicing, dunning and reconciliation implementation (finance features).
- Billing UI for self-service plan selection (no public plans in the first profile).
- School-operational data (academic, attendance, finance) lifecycle beyond archive semantics.
- Isolation reads and audit search (see [Feature 37](feature-37-tenant-isolation.md)).
- Session revocation mechanics and BFF custody (see [Feature 34](feature-34-session-custody.md)); queued-intent replay (see [Feature 39](feature-39-typed-offline.md)).
- Institution-type modules (pre-primary, JSS, secondary) that share the write set but are unrelated to the lifecycle.
- Renew, past-due, reactivate and the rest of the SaaS lifecycle contracts (see [Feature 93 — SaaS Lifecycle, Release Control and Recovery Contracts](feature-93-workflow-account-release-recovery.md)).
- Principal capabilities, grants and delegation (see [Feature 30 — Principal Capabilities](feature-30-principal-capabilities.md)).
- Identity, invitations and learner relationships (see [Feature 21 — Identity, Principal Binding, Invitations and Learner Relationships](feature-21-identity-relationships.md)).
- Domain persistence and lifecycle integrity beyond tenancy (see [Feature 14 — Domain Persistence and Lifecycle Integrity](feature-14-domain-persistence.md)).

---

## Release Status

| Row | FIRST_SCHOOL_PORTAL_V1 | Status |
|-----|------------------------|--------|
| BP-TENANT-RESTRICT-001 | **List A, proposed ENABLED** (row 2), restrict and lift per LB-06-F10 | Enabled once review/receipts and OWNER-OPS-001 settle |
| BP-SAAS-ACTIVATE-001 | **List A, proposed ENABLED** (row 3) | Enabled once OWNER-COMMERCIAL-001 terms exist |
| BP-REVOCATION-001 (control) | Referenced control prerequisite | Applies to every enabled row |
| BP-TENANT-DELETE-001 | List B candidate; disabled (LB-06-F12) | Later same-profile increment (by S3+28, latest 2027-03-01) |
| BP-SAAS-CATALOG-001 / SUSPEND-001 / TRIAL-001, BP-TENANT-CANCEL-001 | List C: disabled | Post-launch |
| BP-SCHOOL-CREATE/RENAME/MOVE/ARCHIVE-001, BP-STAFF-SCHOOL-TRANSFER-001 | Not listed (one standalone school) | Post-launch; proved in test with sibling leaves |
| BP-TENANT-SLUG-CLAIM-001, BP-TENANT-DOMAIN-VERIFY-001 | Not listed | Post-launch; waiting on LB-29 |
| BP-QUOTA-RESERVATION-001, BP-BLUEPRINT-0098-001 | Not listed by id; apply as controls (quota cap fences exist) | Proved in test |

**Activation blockers from the register (generated).** 17 of the 17 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? Answer: only for the rows the release profile enables and only through the evidence below; everything else stays honestly disabled.

1. **Specification integrity.** Evidence: 17 PRODUCT_SPEC rows with 38 criteria, BLUEPRINT.md section 3, ADR-006, LB-04/LB-06-F05/F10/F12, OWNER-COMMERCIAL-001 and the entitlement, subscription and organization code inventory. The spec is correct while the first profile stays one standalone school with written commercial terms.
   - *Falsifiers (evidence that would prove this spec wrong):*
     - The first school being a network or group (the topology and school-create journey would move into the profile).
     - Counsel requiring self-service data return or deletion at signature (the F12 increment would be pulled forward).
     - A provider or billing dependency that cannot reconcile activation to one subscription under replay.
     - Revocation lag measured above the bound on two Vercel instances (the durable-generation design would need a stronger fence).

2. **Implementation conformance.** The traced chain for every row is requirement -> acceptance criterion -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control:
   - Requirement and criterion: the 38 rows of the Test Coverage Map (D1 `SPEC-CASE requirement-trace` binds each to PRODUCT_SPEC).
   - Decision: the owner decisions and ADRs named in Related and in Blueprint Reconciliation; OPEN items name their owning packet.
   - Implementation boundary: `backend/src/entitlements/`, `backend/src/subscriptions/`, `backend/src/organization/`, `backend/src/platform/` (slug, domain, deletion), `backend/src/common/graph-tenancy-lifecycle-policy-helper.ts`, `supabase/migrations/`, generated client projections, portal platform-admin screens.
   - Independent evidence: the four implementation tasks' anchors (policy helper D2, primitive D3, journey D4, acceptance with mutation and mixed-version cases D5), the canonical backend battery and the mutation proof (revert, fail, restore, pass).
   - Production signal: Metrics in Observability & Operations (activation refusals, transition counts, revocation denials and lag, quota conflicts, pair conflicts, partial deletions); restriction state as an operator-visible fact.
   - Detect, contain, reverse: Tenant restriction is the containment lever (reversible, audited); per-operation catalogue state; lift for data return; deletion disabled at launch with dry-run only; migrations reversible until contract; restore replays tombstones.

3. **Completion path.** Critical journeys: operator provisions then activates from written terms; operator restricts and lifts; revocation across instances; (later) school create and staff transfer. SLO signals: zero activation without terms, zero record loss across restrict/lift, revocation denial within the bound. Observation window: the 28-day controlled-release window from go-live, then the exit term to 2027-04-30. Owned follow-ups: written terms, counsel matrix, domain provider, exit-increment date.
   - IMPLEMENTED: every anchor exists and passes in its canonical check; VERIFIED: independent run of the canonical battery with mutation proofs; CODE-CONVERGED: the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H (MASTERPIECE_WORKFLOW); RELEASE-READY and PRODUCTION-COMPLETE: only through the profile receipts, the observation window and the named owner actions - never inferred from tests.
   - Nothing here may be reported FIXED-NOT-LIVE without a named owner action; the owner-action items are listed in Release Status and in Dependencies, Risks & Open Questions.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).
