# Feature: Cohort Profile Evidence: Reach Claims, Performance Budgets, Locale Admission, Operational Signals and Release Trust

**Feature ID:** 08
**BrightPath feature:** BPA-COHORT-PROFILES
**Branch pattern:** `feature/08-cohort-profiles`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Make every statement a cohort profile (country, institution, locale, device, provider, journey) and every operational signal about it provable: availability claims come only from evidenced profile cells, budgets only from measured physical devices, locales only from complete reviewed journeys, signals only from an approved redacted inventory, and activation only from a signed manifest on a pinned key registry.
**Graph tasks:** PRODUCT-D1-BPA-COHORT-PROFILES (spec) · PRODUCT-D2..D5-BPA-COHORT-PROFILES (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-26](feature-26-native-session-custody.md) `PRODUCT-D3-BPA-NATIVE-SESSION-CUSTODY` (before this feature's D4/D5); [feature-35](feature-35-surface-contracts.md) `PRODUCT-D3-BPA-SURFACE-CONTRACTS` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): Graph-declared: GRAPH-SETUP and BLUEPRINT-SEMANTICS only for the D1/D2 chain; D3-D5 of other features (PRODUCT-D3-BPA-SURFACE-CONTRACTS, PRODUCT-D3-BPA-NATIVE-SESSION-CUSTODY) are required before this feature's D4/D5. Feature-file prerequisites: none must ship first; features 01-07 and the other series files consume the profile evidence this feature defines (profile membership of every row is decided here and in ADR-007).
**Related:** PRODUCT_SPEC: BP-BLUEPRINT-0022-001, BP-BLUEPRINT-0023-001, BP-BLUEPRINT-0024-001, BP-OPS-SIGNAL-001 (list A row 46), BP-RELEASE-TRUST-001 (parent BP-RELEASE-MANIFEST-001, AC BP-RELEASE-AC-006). ADR-004 (protected-branch topology), ADR-007 (signed release authority, Proposed), INV-TRUTH-028, INV-VERIFY-050. OWNER_DECISIONS_2026-10-07 LB-05, LB-10 (D10-1..D10-9, ADR-007-A1..A7, LB-10-ACCEPT), LB-26, OWNER-UX-001-Q1, OPS-ALERTING-001, LB-08-PUBLIC-TEXT.

---

## User Stories

### US-08.1: Preserve broad African reach without false availability claims
**As a** product owner and marketing lead  
**I want** every public availability statement to be derived from an evidenced profile cell  
**So that** all 54 countries and every institution/workflow family stay in engineering scope while nothing is advertised as available that has no evidence

**Priority:** P1  
**Independent test:** Compare the marketing site, pricing and in-product claims with the signed profile cells: any claim without an evidenced cell is flagged and the public text is withdrawn or marked unavailable.  
**Acceptance scenarios:** see US-08.1 under Acceptance Criteria

### US-08.2: Ground every performance claim in named physical devices and adverse networks
**As an** engineering lead  
**I want** every performance budget to carry its device, network, percentile, sample window and owner  
**So that** a budget without methodology is invalid and no universal "under 2 seconds" or bundle number is claimed

**Priority:** P1  
**Independent test:** Submit a budget claim missing the percentile or the device: the profile check rejects it; submit one measured on the named low-end phone under the constrained profile: it is accepted as versioned evidence.  
**Acceptance scenarios:** see US-08.2 under Acceptance Criteria

### US-08.3: Admit a locale only when its critical journeys are complete and accessible
**As an** accessibility and localisation reviewer  
**I want** locale admission to exercise complete login and recovery journeys across scripts, direction, scale and assistive technology  
**So that** untranslated critical text or an inaccessible journey fails admission and no language is advertised before its human review is complete

**Priority:** P2  
**Independent test:** Admit the single enabled locale: run login and recovery with long names, text scaling, keyboard and screen reader; a missing translation key in a critical string fails admission.  
**Acceptance scenarios:** see US-08.3 under Acceptance Criteria

### US-08.4: Emit, retain and alert on one approved operational signal
**As a** solo on-call operator  
**I want** each critical journey to emit a redacted, bounded-cardinality signal with an owned alert and runbook  
**So that** failures are detected and recovered, missing signals never read as healthy, and analytics, crash and replay stay independently disabled

**Priority:** P1  
**Independent test:** Inject provider outage, delayed provisioning, audit failure and seeded PII into a journey: bounded redacted signals fire to the named owner, a missing signal alerts, and no raw identifier survives.  
**Acceptance scenarios:** see US-08.4 under Acceptance Criteria

### US-08.5: Verify a release manifest against a pinned trust registry
**As a** release engineer and owner  
**I want** a release manifest to bind its digests, provenance, signers and expiry and to be verified against a pinned authorized-key registry outside caller control  
**So that** wrong, unknown, revoked or expired keys, insufficient quorum, replayed sequence numbers and broken branch ancestry all deny activation

**Priority:** P1  
**Independent test:** Present manifests signed by a wrong key, a revoked key, an expired key, with insufficient quorum, with an older sequence and with broken dev-to-main ancestry: each is denied; a correctly signed, in-sequence, ancestry-clean manifest verifies.  
**Acceptance scenarios:** see US-08.5 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-BLUEPRINT-0022-001): The platform and its public surfaces MUST preserve broad African reach as an engineering objective without any availability claim: a claim is allowed only where an evidenced profile cell supports it, missing cells MUST stay unavailable, and all 54 countries and institution/workflow families MUST remain in engineering scope. This control prerequisite grants no end-user capability by itself.
  - Acceptance `BP-BLUEPRINT-0022-AC-001`: Compare public availability to actual evidenced profile cells; missing cells stay unavailable while all 54 countries and institution/workflow families remain in engineering scope.
- **FR-002** (BP-BLUEPRINT-0023-001): The platform MUST accept a performance claim only with its measurement method: named physical devices, percentile, sample/window and network, power and storage conditions; a budget without that methodology MUST be invalid. This control prerequisite grants no end-user capability by itself.
  - Acceptance `BP-BLUEPRINT-0023-AC-001`: Measure startup/interaction/API/payload/memory/battery/storage/sync on named physical devices with percentile, sample/window and network/power/storage conditions; missing methodology invalidates a budget claim.
- **FR-003** (BP-BLUEPRINT-0024-001): The platform MUST admit a locale only when its complete critical journeys (starting with login and recovery) pass the RTL, script-glyph, long-name, text-scale, keyboard, switch and screen-reader checks and, on native, the 48dp-target check, with professional or context-competent review; untranslated critical text MUST fail locale admission; web MUST meet WCAG 2.2 AA and native MUST have equivalent testable semantics. This control prerequisite grants no end-user capability by itself.
  - Acceptance `BP-BLUEPRINT-0024-AC-001`: Exercise RTL, script glyphs, long localized names, scale, keyboard/switch/screen reader and 48dp native targets across login and recovery; untranslated critical text fails locale admission.
- **FR-004** (BP-OPS-SIGNAL-001): The platform MUST emit and retain one approved operational signal per critical journey or control with correct unit and outcome, redaction, bounded labels, missing-signal detection, an alert owner and runbook, and retention from the data-class schedule. Operational telemetry, product analytics, crash diagnostics and session replay MUST remain separately approved inventories that cannot borrow each other's approval; a successful HTTP response or green UI MUST NOT stand in for outcome evidence.
  - Acceptance `BP-OPS-SIGNAL-AC-001`: exact-artifact semantic test plus PII/secret/cardinality mutation proves correct unit/outcome, redaction, bounded labels, missing-signal detection, alert owner/runbook and retention
  - Acceptance `BP-BLUEPRINT-0027-R02-AC-001`: Inject queue delay, provider outage and restore corruption; alert with bounded redacted fields and demonstrate application recovery, not merely a successful backup job.
  - Acceptance `BP-BLUEPRINT-0099-R01-AC-001`: Inject missing-scope, delayed provisioning, held quota and exceptional support cases; each emits bounded category/age signal and routes to its named recovery owner without protected IDs.
  - Acceptance `BP-BLUEPRINT-0157-R01-AC-001`: Emit login/recovery events with seeded raw email/phone/IP/token: only approved transformed fields survive; expiry follows the selected data-class schedule, not a fixed two-year default.
  - Acceptance `BP-BLUEPRINT-0159-R02-AC-001`: Inject audit/telemetry failure across login, invite, recovery, factor and elevation; required audit blocks reversible transition and missing operational signal cannot report healthy.
  - Acceptance `BP-BLUEPRINT-0189-R01-AC-001`: Use independently computed decimal/rounding oracle, wrong-school fixtures, stale policy, forbidden self-approval and partial-render mutations; each must fail its exact boundary before restored success.
  - Acceptance `BP-BLUEPRINT-0245-R01-AC-001`: Independent fixtures mutate protected-field screening, reviewer conflict, effective-time revocation, exact rounding, duplicate partial bank export and payslip scope; each fails before restored success and manual recovery is rehearsed.
  - Acceptance `BP-BLUEPRINT-0280-R01-AC-001`: A synthetic indeterminate payment and callback authentication failure trigger distinct redacted owned alerts; a sandbox or green UI cannot yield a live settlement readiness receipt.
  - Acceptance `BP-BLUEPRINT-0455-R03-AC-001`: Withdraw analytics consent while a device has queued events; replay obeys the distinct approved event inventory, retention and kill switch rather than the SDK default.
  - Acceptance `BP-BLUEPRINT-0463-AC-001`: Simulate provider acceptance without final outcome; the dashboard shows request/acceptance separately and alerts on unresolved reconciliation age rather than reporting completion.
  - Acceptance `BP-BLUEPRINT-0492-AC-001`: Leave an indeterminate workflow without a state-age alert or recovery owner; it cannot become complete from a successful HTTP response alone.
  - Acceptance `BP-BLUEPRINT-0433-FRESH028-AC-001`: With only the exact operational signal inventory approved, emit a valid bounded latency/outcome signal and reject unapproved fields, excessive label cardinality and wrong artifact identity. Analytics, crash and replay remain independently disabled and cannot borrow that approval.
- **FR-005** (BP-RELEASE-TRUST-001): The platform MUST verify a release manifest that binds its schema/version, identity, digest, predecessor/sequence, window, target environment and cohort, artifact-set and operation-catalogue digests, dependency graph, configuration and evidence digests, issuer/signers, algorithm and key IDs, quorum receipt, branch/CI provenance and suspension/revocation/rollback controls, using a pinned authorized-key registry outside caller-controlled data. A name, commit, checksum, self-declared key or a valid signature by an unauthorized key MUST prove nothing.
  - Acceptance `BP-RELEASE-AC-006`: Trust tests cover wrong/unknown/revoked/expired keys, insufficient or conflicting quorum, forged self-supplied keys, sequence replay, authorized emergency lowering, unauthorized rollback, key rotation overlap, compromise and loss. Protected-branch ancestry and build/CI receipts are verified as inputs rather than asserted by the manifest signer.
  - Acceptance `BP-BLUEPRINT-0025-R01-AC-001`: A release with correct binaries but broken dev-to-main merge ancestry or missing main-to-dev reconciliation must fail provenance admission.
  - Acceptance `BP-BLUEPRINT-0334-R02-AC-001`: A profile missing jurisdiction, institution, locale, device, identity, provider or journey/data owner bindings cannot activate; signed bytes and exact operation/artifact membership remain required.
  - Acceptance `BP-BLUEPRINT-0384-R02-AC-001`: Bootstrap must load a trusted key registry without first needing an enabled business profile; unknown key, insufficient quorum and older monotonic manifest generation deny activation.
- **FR-006** (BP-RELEASE-AC-001, INV-AUTHZ-028): Release admission MUST fail closed: no operation is reachable until the signed manifest, the operation catalogue and the profile enable it, and a disabled row has no reachable success path (routes, navigation, jobs absent or denied at the server).
- **FR-007** (INV-TRUTH-028): A public product claim MUST be supported by the release profile; the marketing, privacy and terms text, pricing and in-product copy are checked against the profile cells, and an unsupported claim blocks release (LB-08-PUBLIC-TEXT).
- **FR-008** (INV-SEC-005, LB-26): Operational signals, logs, audit facts and error reports MUST NOT carry raw email, phone, IP, user agent, credential, token, learner or payment data; only the approved transformed fields survive, with a seeded-canary test in the production artifact before any provider is enabled.
- **FR-009** (INV-TENANCY-001, ADR-006): Profile, cohort and manifest reads and writes MUST carry explicit tenant (and, where school-scoped, leaf) predicates; cohort membership changes are control-plane transitions with their own authorization and receipt, never caller-selected scope.
- **FR-010** (FR-001, FR-007, FR-009): Profile cells MUST be produced only by the governed cell-set lifecycle. A named drafter records an append-only draft (the whole cell set of one profile key, with a reason); a different named approver publishes it as the next profile version. Both also need a live platform-operator grant, a write needs a fresh step-up, and a support session is refused. Profile cells are CONTROL_PLANE data (platform scope, no tenant column).
  - Who: drafting and publishing pass the port `CohortProfileLifecycleAuthority` (family `release.profile_cells`), whose default refuses (`PROFILE.CAPABILITY.NOT_GRANTED`); no role name or rank grants either. The publisher MUST NOT be the drafter (`RELEASE.TRANSITION.NOT_PERMITTED`; the database refuses it too).
  - Versions: the server allocates the version above every version already held by the cells, the publications and the release manifests of that key, so a publication never fills a version a manifest already names. A correction or withdrawal is a new version; drafts, publications and published cells are never updated or deleted (the database refuses it). A draft whose base is no longer the latest publication is refused (`RELEASE.TRANSITION.CONFLICT`); so is publishing a draft twice. An unknown draft answers `RESOURCE.NOT_FOUND`.
  - Effect: a publication takes effect at `effective_from` (default: the publication time; never earlier). Readers use the latest publication in force at the read time; a version not yet in force is never read. With no publication in force a reader behaves as before the lifecycle existed. Publishing changes no manifest and enables no operation.
  - Writes are idempotent by `intent_id` bound to the actor (a different request answers `PROFILE.INTENT.CONFLICT`), carry their audit fact in the same transaction, and have no success path in a release runtime until catalogued. Lists are keyset pages of at most 100.
  - PROVISIONAL clarification (brief b0101 J124, 2027-01-01), who: the named drafter and approver are persons the verified operator roster names for `release.profile_cells.draft` or `release.profile_cells.publish` and who hold a live stored platform operator grant. A write also needs the platform elevation of the acting session. With no roster installed nobody is named.
  - AC-J124-1: each write reads duty, grant and elevation before a stored answer is returned and again, after a per-profile-key lock, in the writing transaction. Only the newest draft of a key can be published (`RELEASE.TRANSITION.CONFLICT`). A refusal before the first write is proven to have no effect.
  - AC-J124-2: a withdrawal is a new version in which every cell is `UNAVAILABLE`, drafted by one person and published by another. No route takes `APPLIES` or any other applicability value: a cell status outside `EVIDENCED`, `UNAVAILABLE`, `PLANNED` is refused and nothing is written.
  - AC-J124-3 (screen): the platform menu offers the profile cell screen only to a person holding one of the two duties and a live grant. The profile is picked from admitted release profiles, never typed. A new cell is `PLANNED` or `UNAVAILABLE`; `EVIDENCED` and its evidence reference are only carried from the published set, because no route lists evidence.
- **FR-011** (FR-009): Cohort membership MUST change only through the governed membership lifecycle. A named drafter records an append-only draft (one tenant, one cohort key, `ACTIVE` or `REMOVED`, with a reason); a different named approver publishes it as the next version of that tenant and cohort. Membership is CONTROL_PLANE data keyed by tenant.
  - Who: port `CohortProfileLifecycleAuthority` (family `release.cohort_membership`), default refuses. Publication also requires a change receipt (`receipt_ref`) that the same port verifies against the exact draft; this is the binding point for the release-approver and emergency-disable signatures of Data Ownership & Isolation, and its default refuses (`RELEASE.TRANSITION.NOT_PERMITTED`). The publisher MUST NOT be the drafter (the database refuses it too).
  - Versions: drafts and publications are never updated or deleted. A draft whose base is no longer the latest publication of that tenant and cohort is refused (`RELEASE.TRANSITION.CONFLICT`). An unknown tenant or draft answers `RESOURCE.NOT_FOUND`; publishing and listing name the tenant, so a draft of another tenant is unknown.
  - Effect: for one tenant and cohort, the latest publication in force at the read time decides membership and overrides an older `cohort_members` row; with none in force the `cohort_members` row is read exactly as before. Existing `cohort_members` rows are not rewritten or imported, and that table gains no writer. Membership alone admits no operation: admission still needs the signed manifest, catalogue and profile (FR-006).
  - Relation to the release-authority lane: its signed cohort assignments (ADR-007 D-CP-8) remain the authority of the release-authority gate. This lifecycle feeds only the feature-08 readers and does not write or replace those assignments.
  - Writes are idempotent by `intent_id` bound to the actor, carry their audit fact in the same transaction, and have no success path in a release runtime until catalogued. Every tenant read carries the tenant predicate. Lists are keyset pages of at most 100.
  - PROVISIONAL clarification (CTO 2026-12-31), who and what receipt: the named drafter and approver of `release.cohort_membership` are persons the verified operator roster names for `release.cohort_membership.draft` or `release.cohort_membership.publish` and who hold a live stored platform operator grant; drafting and publishing each need a fresh step-up of the acting session. `receipt_ref` is the effect id of a signed cohort change that release authority already verified and stored for the installed target. It holds only when that revision is of the draft's cohort, the newest tenant-wide assignment of the draft's tenant was written by it, is not ended and says the same as the draft (`ACTIVE`: this cohort, `REMOVED`: no cohort), and no signer of it is revoked as compromised. It is read inside the publishing transaction. The signed body names no draft, so the draft's whole content (tenant, cohort, status) is what is compared. `release.profile_cells` is named by its own two duties (FR-010 clarification below), never by a membership duty.
- **FR-013** (J023–J025, what the operator lists hold; PROVISIONAL, CTO rulings 2026-12-31):
  - AC6 (J125, PROVISIONAL): the membership picker labels its subjects as tenants. Offer live tenants only, by id and name; omit cohort claims without claims-read authority. Use stable identifiers, not names, for rows. Offer signed cohorts of the installed target only and use the signed identifier vocabulary.
  - AC7 (FR-011): check signed duty, live platform grant and session elevation before replay and again inside each writing transaction. Refuse unavailable authority, stale drafts and same-person publication across sessions. A refused step-up binds the original intent including reason; release a pre-effect refusal for unchanged retry, never an uncertain outcome.
  - AC1 (membership source): membership is read only through the in-force helper of the governed membership lifecycle (its latest publication in force, else the `cohort_members` row). These screens add no second writer.
  - AC2 (school list): the tenant-claims screen lists every live school by name, paged and searchable, with its cohort or "no release profile yet", to a person the server finds on the verified operator roster with a live stored grant for `profile.claims.read`. It answers id, name and cohort only. Choosing a school with no cohort says "This school has no release profile yet." The claim check and budget requests name a profile, not a school, so those two screens choose a profile only.
  - AC3 (profile list): the claim check and budget screens list the names and versions of admitted release profiles of this environment, to a rostered operator with a live grant for either capability, or for either profile cell duty (FR-010, PROVISIONAL). With none, the screen says that no profile has been admitted and that admission needs a signed release manifest and a configured release ancestry source.
  - AC4: a person the server would refuse sees a sentence, not the screen's form (a role label alone opens nothing); refusals of locale, budget and inventory writes show the server's reason.
  - Proof: `backend/src/cohort-profiles/operator-reads-grant.repo-contract.test.ts` (AC2, AC3 admit and refuse), `apps/portal/src/pages/platform/cohort-profiles/OperatorEvidence.test.tsx` (AC2–AC4).
  - AC5 (membership screen): an operator the roster names chooses a school by name and a cohort from the signed cohorts, gives a reason and drafts; a second operator publishes by choosing one of the stored signed changes that match the draft, shown by date and signer role, never a typed id. With none, the screen says "A signed release change for this school is still missing."
- **FR-012** (J023–J027, operator claims and signals): Offer tenant claims, copy checking, measured budgets, locale submission/admission and signal drafting/approval by the live platform grant and exact published operation. This does not enable a release row or install a roster.
  - AC1: Pick a tenant from authorized cohort pages and a profile from manifest pages. Never type record identifiers. Ask for platform elevation before each POST; cancellation sends nothing. Explain missing operator roster, empty data and refusals. PROVISIONAL: the pickers are the FR-013 lists, admitted by the screen's own capability; never fall back to the role-only directory or free text.
  - AC2: The real HTTP routes require a live stored platform operator grant and an installed live roster entry, refuse school, foreign tenant and support sessions and require session elevation for writes. An absent roster grants nothing.
  - AC3: Another operator must review identical locale or inventory content; refuse the drafter. PROVISIONAL: without a draft listing, both operators select the same evidence file for review. No file constitutes authority, no client-side draft persistence or automatic replay.
  - AC4: Both TypeScript surfaces compile; portal source ≤300 lines, services ≤200 and controllers ≤150.
  - Proof: `apps/portal/src/pages/platform/cohort-profiles/OperatorEvidence.test.tsx` (AC1, AC3), `backend/src/cohort-profiles/operator-evidence.repo-contract.test.ts` (AC1–AC3, signed test roster only), surface type checks and source line counts (AC4).
  - AC1 navigation proof: `backend/src/ux-journeys/staging-operator-projection.INV-AUTHZ-045.spec.ts` and `apps/portal/src/tests/components/navigation/capability-projection/FR-010.boundScreenEntries.test.tsx` exercise the non-release projection and sidebar. The menu answers a screen only to a person who holds both a roster entry for it and a live stored grant (feature 30 FR-094). Release publication still needs the exact route. The route permits the act on the same two facts. A generic grant refusal may mean no verified roster; never assert that it does.
  - AC5 (J024): a refused claim check shows the server's reason and each claim it names. Proof: `apps/portal/src/pages/platform/cohort-profiles/OperatorEvidence.test.tsx` ("J024 shows which claims the server does not support, with the server reason").
  - Evidence file format: one UTF-8 JSON object, at most 256 KiB, containing the existing locale admission or signal inventory request without `intent_id`. Include `locale` in the locale file; it becomes the path parameter. The same file is reviewed on both desks. No extra keys, implicit passing checks or imported author identity. An unconfirmed write may be retried with the unchanged intent only.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0022-001`, `BP-BLUEPRINT-0023-001`, `BP-BLUEPRINT-0024-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-OPS-SIGNAL-001` | ATOMIC_REQUIREMENT / PILOT_TEMPLATE_UNAPPROVED | 001..004, 007, 010..013 | 005..006, 008..009 |
| `BP-RELEASE-TRUST-001` | CONTROL_PREREQUISITE / PILOT_TEMPLATE_UNAPPROVED | 007, 010..013 | 001..006, 008..009 |

---

## Assumptions

- This feature is the cross-cutting profile-evidence family. Its graph write footprint is `backend/src/settings/**` (system, data-privacy, integrations, audit-log read, localization DTO) and twenty portal settings pages; the signal emitters, the release-envelope enforcer and the manifest verifier themselves live in other modules (ADR-007 work, the monitoring/logger common code, the release-authority lane). Anchors here therefore test the profile, settings and evidence-binding contracts in the declared files. No declared graph feature owns the manifest verifier primitive, and `BP-RELEASE-TRUST-001` is in this feature's `ac_map`, so its four criteria are anchored in two new spec files under `backend/src/common/` listed in `new_paths` (`release-manifest-verifier.spec.ts` for the strict, pure verifier at D3; `release-trust-admission.spec.ts` for bootstrap and manifest admission through the activation compare-and-swap at D4). The runtime envelope that gates every operation (the successor of `ReleaseAdmissionGuard`, declared by the surface-contract features) consumes the verifier and is proved there. This split and the verifier's code placement are recorded as an open question.
- `BP-OPS-SIGNAL-001` is list A row 46 of FIRST_SCHOOL_PORTAL_V1 (proposed ENABLED). The other four requirements are control prerequisites referenced by the profile and never enabled; `BP-RELEASE-TRUST-001` is a pilot-table control whose parent `BP-RELEASE-MANIFEST-001` is a `BP-RELEASE-*` control with evidence-blocked cells.
- ADR-007 is Proposed. Owner decisions LB-10 D10-1..D10-9 and ADR-007-A1..A7 were decided by the delegated Claude Code session and become the owner's own only when TRUST-R1 (by 2026-10-30) and TRUST-R2 (by 2026-11-16) are signed; this file specifies the criteria and does not treat any key, quorum or role as established.
- The first-school profile fixes (draft, LB-05/LB-10/LB-26/OWNER-UX-001-Q1): staff-only portal, English only, online-only, no service worker, Vercel runtime logs plus scrubbed backend error reports only (no PostHog, replay or browser Sentry), a Slow-4G-or-worse constrained profile and one named entry-level Android phone (at most 3 GB RAM) bought by 2026-11-06; no numeric performance budget is set until measured.
- Live state: `backend/src/settings` mixes tenant settings, AI settings, communication secrets, privacy and integration stores; there is no versioned profile object and no manifest verifier (only the temporary fail-closed `ReleaseAdmissionGuard` in `backend/src/common/guards/release-admission.guard.ts`, which refuses every product operation in production/Vercel runtimes except two tenant-data-free probes and is containment, not the future envelope), and the marketing privacy and terms pages assert legal compliance claims that INV-TRUTH-028 excludes (the legal bodies were replaced by a neutral placeholder pending counsel under LB-08; the pages keep that placeholder until counsel's text is approved). The existing settings spec files were listed; they cover legacy behaviour and, at most, fragments of the 19 criteria, and none is reused as an anchor.
- Capability names are working labels; `catalogue_operation_id` values come from the ADR-007 catalogue (LB-09).

---

## Edge Cases

- Marketing copy claims a country, language or provider that has no evidenced profile cell: flagged by the public-claims check of gate `[21]` (INV-TRUTH-028; any new claim check is added under its own clause, gate `[41]`); the copy is withdrawn or marked "not yet available" (never silently kept).
- A budget quoted from a dated device name or a bare "3G" label: rejected; it needs the exact model, OS, memory, storage, browser and network profile as versioned evidence.
- A percentile reported without sample size or window: invalid claim; the dashboard shows "unmeasured", not a number.
- A locale has translations but one critical string (login error, recovery message) is untranslated: admission fails with the key id; no silent fallback to another language in a critical flow.
- Right-to-left or Ethiopic script is requested while the profile is English-only: unavailable; no partial enablement.
- A signal label contains a tenant id, email or request body: rejected by the bounded-cardinality/redaction check; the event is dropped and a redacted counter increments.
- A journey emits no signal for longer than its state-age threshold: the missing-signal alert fires; the dashboard never reports healthy by absence.
- Provider accepts a request but the final outcome is unknown: request, acceptance and outcome are displayed separately; an unresolved-age alert fires; the workflow cannot read as complete from HTTP 200.
- Analytics consent withdrawn while a device has queued events: replay obeys the approved inventory and kill switch, not the SDK default.
- Manifest signed by a correct key but with an older sequence number, an expired window or the wrong environment selector: denied; the predecessor remains in force.
- Bootstrap needs the key registry before any business profile exists: it loads from the pinned registry without enabling any business operation.
- Release with correct binaries but merged outside the protected `dev` -> `main` provenance or without the `main` -> `dev` reconciliation: fails provenance admission.

---

## Success Criteria

- **SC-001**: Every Gherkin scenario in this file has an executable anchor for each of PRODUCT-D1..D5-BPA-COHORT-PROFILES (19 rows x 5 tasks = 95 rows).
- **SC-002**: A claims check over the marketing, pricing, privacy and terms text and in-product copy finds zero claims without an evidenced profile cell (mutation proof: add an unsupported country claim and watch the D3 and D5 anchors fail).
- **SC-003**: No budget in a profile or report lacks device, percentile, sample/window and conditions; a budget with a missing field is rejected by a test that can fail.
- **SC-004**: The seeded-canary test (raw email, phone, IP, token, exception text) emits only approved transformed fields in the production artifact; unapproved fields and high-cardinality labels are rejected.
- **SC-005**: Every critical journey enabled by the profile has an emitted signal, an alert owner and a runbook; deleting a signal makes the missing-signal alert fire in a fault-injection test.
- **SC-006**: Manifests with wrong/unknown/revoked/expired keys, insufficient quorum, replayed sequence, wrong environment or broken ancestry are all denied, and a valid manifest verifies, on the deployed artifact.

---

## Data Ownership & Isolation

Scope discriminant: profile, cohort and manifest data are **control-plane** classes (platform scope, closed catalogue, server-derived scope, independently reviewed authorization contract, per CLAUDE.md rule 5 and ADR-006), while tenant settings and school-facing evidence are **SCHOOL/TENANT** scope with explicit tenant and leaf predicates.

| Rule | Requirement |
|------|-------------|
| Read scope | Platform operators read manifests, key registry state and cohort membership; a school administrator reads only their own tenant's profile summary and audit facts; no school reads another tenant's cohort or signals. Signals carry opaque ids only. |
| Write scope | Manifest admission and transitions are control-plane operations signed by the release-approver, emergency-suspend or emergency-disable role of ADR-007; tenant settings writes need the tenant capability. No role label or rank writes a manifest (INV-AUTHZ-001, gate [37]). |
| Delegation ceiling | Cohort additions need the release-approver signature and a receipt; removals the emergency-disable signature; a runtime-signed registry entry can only reduce authority (LB-10-ACCEPT). A tenant admin cannot widen the cohort or enable an operation. |
| Separation of duties | Build attester, approver, promoter and emergency-disable are distinct roles (D10-1); the author of a manifest is not its sole approver where the quorum permits two roles. |
| Cross-scope access | A caller-selected tenant, school or cohort id never selects scope; unknown or unauthorized identifiers answer an identical denial (INV-AUTHZ-025). |
| Implementation | One control-plane scope helper for manifest/cohort operations and the existing organization/tenant helpers for settings; equivalent routes share authority (INV-AUTHZ-007, INV-AUTHZ-016). |

---

### Closed catalogue class CONTROL_PLANE: profile cell tables

Migration `20261230012800_08_profile_cell_lifecycle.sql`. `profile_cell_drafts`,
`profile_cell_draft_cells` and `profile_cell_publications` have no `tenant_id`: they are the closed
catalogue class `CONTROL_PLANE`. Owner: release authority (FR-010). Writers: the draft and
publication routes only. A draft requires the named drafter and a publication the named publisher,
who is not the drafter; both require a live platform-operator grant and a fresh step-up and refuse a
support session; every one of these authorities refuses everyone today. Readers: the draft and
publication lists and the cell readers. Scope is the profile key; no caller-supplied tenant or school
selects a row. RLS is on and denies `anon` and `authenticated`; `service_role` holds SELECT and
INSERT only; triggers refuse update, delete and truncate.
Review: `merge-receipts/review-platform-tables-35d2598f5e.md` and `review-platform-tables-1230b.md`.
Provisional until the owner confirms.

The cells of a draft are typed rows, one per numbered position, never a JSON value. The database
refuses at commit a draft that does not hold every cell it declares.

## Key Entities

- **ReleaseProfile (and subprofiles)**: country/jurisdiction, institution, locale, device/performance/network, identity, provider, journey and data/retention/owner bindings (Blueprint 12.1, proposed).
- **ProfileCell / EvidenceReceipt**: one claim (availability, budget, locale) with its evidence reference, owner and status.
- **PerformanceBudget**: metric, device (exact model, OS, memory, storage, browser), network profile, percentile, sample/window, owner, measured value.
- **LocaleAdmission**: locale, script/direction, journey coverage, translation-key version, human-review evidence, accessibility evidence.
- **OperationalSignalInventory / Signal**: approved fields, unit, outcome, label bounds, retention, alert owner and runbook; separate inventories for analytics, crash and replay.
- **ReleaseManifest, KeyRegistry, SignerRole, QuorumReceipt, Cohort, Transition**: ADR-007 control-plane objects.
- **Audit fact** (required, atomic with each protected transition).

---

## API Requirements

Proposed operations (`catalogue_operation_id` assigned by LB-09; ADR-007 and its schema are Proposed, so nothing below is release-enabled). Control-plane operations are platform-scope and not reachable by tenant tokens. All mutations require `Idempotency-Key` plus a stable `intent_id`, declare `ZERO_OR_ONE` cardinality and write a required audit fact atomically.

| Method | Path (proposed) | Requirement | DTO / response | Notable errors |
|--------|-----------------|-------------|----------------|----------------|
| `GET` | `/profile/claims` | BP-BLUEPRINT-0022-001 | `ProfileClaimsDto` (cells with status `EVIDENCED` / `UNAVAILABLE`) | none (public-safe projection) |
| `GET` | `/profile/claims/tenants/{tenantId}` | BP-BLUEPRINT-0022-001 | `ProfileClaimsDto` of the tenant a platform operator names (feature 30 FR-052, PROVISIONAL, ledger BM-237) | 403 `PROFILE.CAPABILITY.NOT_GRANTED` |
| `POST` | `/profile/claims/check` | BP-BLUEPRINT-0022-001 | `CheckClaimsDto` (text blocks) -> unsupported-claim list | 422 `CLAIM_UNSUPPORTED` |
| `POST` | `/profile/budgets` | BP-BLUEPRINT-0023-001 | `RecordBudgetDto` (`metric`, `device_ref`, `network_profile`, `percentile`, `sample_window`, `value`) | 422 `METHODOLOGY_MISSING` |
| `POST` | `/profile/locales/{locale}/admission` | BP-BLUEPRINT-0024-001 | `LocaleAdmissionDto` (journeys, evidence refs) | 422 `UNTRANSLATED_CRITICAL_TEXT`, `A11Y_EVIDENCE_MISSING` |
| `POST` | `/ops/signal-inventories` | BP-OPS-SIGNAL-001 | `ApproveSignalInventoryDto` (fields, unit, labels, retention, owner, runbook) | 422 `FIELD_UNAPPROVED`, `CARDINALITY_UNBOUNDED` |
| `GET` | `/ops/signals/{journey}` | BP-OPS-SIGNAL-001 | redacted aggregate; `state_age`, `last_seen` | 404 unknown journey |
| `POST` | `/control/manifests` (verify/admit) | BP-RELEASE-TRUST-001 | `AdmitManifestDto` (manifest bytes, signatures) | 403 `KEY_UNKNOWN`, `KEY_REVOKED`, `KEY_EXPIRED`, `QUORUM_INSUFFICIENT`, `SEQUENCE_REPLAY`, `ENV_MISMATCH`, `PROVENANCE_BROKEN` |
| `POST` | `/control/manifests/{id}/transitions` | BP-RELEASE-TRUST-001 | `TransitionDto` (target state, signer role, receipt) | 403 role not permitted for transition |
| `GET` | `/control/manifests`, `/control/cohorts` | BP-RELEASE-TRUST-001 | cursor pagination `limit` <= 100 | 403 not platform scope |

Authorization predicate: authenticated principal, exact capability (platform control-plane capability for `/control/**`), derived scope (never caller-selected), then fresh registry/manifest state at commit. `GET /profile/claims` is an authenticated read (portal session through the ADR-005 BFF); it is not an anonymous route, and the marketing site consumes the claims projection as a reviewed build-time artifact rather than by anonymous runtime calls (OPEN item below if the owner wants an anonymous route, which would then need the SECURITY_SPEC 1.2 anonymous abuse model).

**Rate limits (provisional values per SECURITY_SPEC 1.2; LB-34 calibration replaces them with measured values and an abuse-test receipt).** Counters live in the shared `PostgresThrottlerStorage` and fail closed when storage is unavailable; over-limit answers `429` with `Retry-After`. Reads (`GET /profile/claims`, `/ops/signals/{journey}`, `/control/manifests`, `/control/cohorts`) use the global tiers of `backend/src/app.module.ts` (short 5/1 s, medium 30/10 s, long 120/60 s); `POST /profile/claims/check`, `/profile/budgets`, `/profile/locales/{locale}/admission` and `/ops/signal-inventories` use `@Throttle({ long: { limit: 20, ttl: 60_000 } })` per principal; `/control/manifests` and `/control/manifests/{id}/transitions` use `@Throttle({ long: { limit: 5, ttl: 60_000 } })` per principal, and a verification failure does not reset or refund the counter (verification-flood control).

Error codes in the table (`CLAIM_UNSUPPORTED`, `METHODOLOGY_MISSING`, `KEY_UNKNOWN`, ...) are working labels: each MUST be registered in `backend/src/common/errors/error-codes.ts` in that file's `DOMAIN.CATEGORY.SPECIFIC` form (for example `PROFILE.CLAIM.UNSUPPORTED`, `RELEASE.KEY.UNKNOWN`) and published through OpenAPI before an anchor asserts it. DTOs use class-validator and Swagger decorators; OpenAPI and generated clients are regenerated through the pinned scripts. Public-safe claim projections never include tenant data.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal (MUI v7) is the only surface of the draft profile. Twenty settings pages are the declared neighbours (`AISettings*`, `AccessibilitySettings*`, `AdmissionNumberSettings`, `ContractOverrides`, `CountriesManager`, `CountryPresetPage`, `LocaleSettingsPage`, `NotificationPreferencesPage`, `PrivacySettingsPage`, `SecuritySettings*`, `SessionManagement*`, `SubscriptionSettings`, `TranslationsManager`, `ValidationRulesPage`); control-plane screens are platform-admin only.

| Screen | States that MUST exist |
|--------|------------------------|
| Country / preset / locale settings | each country, language or provider shows `Evidenced` or `Not yet available`; no "coming soon" implying a date; loading, empty, error, denied; English-only note; offline = online-only notice |
| Accessibility settings | reflect enabled WCAG and preference capabilities only; unavailable options absent, not disabled-looking |
| Privacy / security / session settings | show the provider list and telemetry stance from the profile; no analytics toggle exists while analytics is disabled |
| Platform-admin: manifests, cohorts, key registry | read-only state, transition history and receipts; denied for tenant users; "verification failed" with reason code; no edit-in-place |
| Operations: signal dashboard (platform/operator) | request, acceptance, outcome and reconciliation age shown separately; "no data" shown as unknown and alerting, never green |

Accessibility: WCAG 2.2 AA, no colour-only status, keyboard-complete dialogs, long and multi-part names. A control that does not execute an enabled operation MUST NOT render (INV-TRUTH-003).

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Migrations only, RLS on every new table, `tenant_id` (and leaf `organization_id` where school-scoped) on tenant data; control-plane tables are a closed catalogue class with server-derived scope and no tenant client grant.

| Table (proposed) | Key columns and constraints |
|------------------|-----------------------------|
| `release_profiles` / `profile_cells` | `profile_id`, `version`, subprofile bindings, cell `status`, `evidence_ref`, `owner`; immutable versions |
| `performance_budgets` | `metric`, `device_ref`, `network_profile`, `percentile`, `sample_window`, `value`, `owner`; NOT NULL on all methodology columns |
| `locale_admissions` | `locale`, `script`, `direction`, `journey_coverage`, `translation_key_version`, `review_ref`, `a11y_ref` |
| `signal_inventories` / `signal_inventory_fields` | approved fields, unit, label bounds, retention class, alert owner, runbook ref; one inventory per telemetry type (operations, analytics, crash, replay) |
| `release_manifests` / `manifest_transitions` / `key_registry` / `cohort_members` | ADR-007 objects; append-only transitions with receipts; unique `(environment, sequence)`; no tenant grant |

Existing settings tables (tenant settings, `admission_number_settings`, integrations, audit-log read paths) are extended, not replaced; audit facts and BFF session events remain database records under the LB-08 schedule (not telemetry). Never hand-edit generated Prisma/Supabase types.

---

## Security, Privacy & Offline

**Threats:** false availability or legal-compliance claims, invented performance numbers, untranslated critical text shipped as supported, PII or secrets in logs/signals/crash reports, high-cardinality labels leaking identifiers, missing signals read as healthy, analytics/replay enabled through an SDK default, forged or replayed manifests, unauthorized key use, rollback to a vulnerable release, cohort widened by a tenant admin, bootstrap abused to run business operations.

**PII classes:** none intended in signals; opaque ids only (tenantId/userId as identifiers, never metric labels, one-day platform retention, LB-26). Manifests and registries hold public keys and digests, not secrets; private keys live on hardware tokens or KMS (ADR-007, D10-2).

**Audit events (atomic, redacted):** profile/cell changes, budget recorded, locale admitted/refused, signal inventory approved, manifest admitted/refused/transitioned, key registered/revoked, cohort membership changed, claims-check failures. A missing audit write blocks the transition (BP-AUDIT-WRITE-001).

**Authorization denials:** every denial (tenant token on `/control/**`, cohort widening, unknown key, role-rank-only actor) is logged and counted with operation class, outcome code, release SHA and correlation id only; no tenant, school, user, key id, manifest bytes or request payload appears in the log line, metric label or response (CLAUDE.md rule 8, INV-SEC-005), and unknown and unauthorized identifiers answer the same response (INV-AUTHZ-025).

**Offline:** none. Profile, manifest and signal operations are online, server-authoritative and revalidated at commit; the portal is online-only with no service worker in the draft profile (OWNER-UX-001-Q1, LB-18); queued telemetry is not used.

---

## Non-Functional Requirements

Budgets below are NOT claims: per BP-BLUEPRINT-0023 no number is a budget until it has a device, percentile, sample/window and owner; thresholds are frozen from measurement (OWNER-UX-001-Q1).

| Area | Requirement |
|------|-------------|
| Latency (server, p95) | Claims projection <= 200 ms; manifest verification <= 500 ms (signature checks plus registry read); signal read <= 300 ms. Planning values, replaced by measured thresholds. |
| Portal / phone | Settings pages are lazy-loaded chunks; measurement method for startup/interaction/API/payload/memory/battery/storage/sync is fixed here, values come from the named entry-level Android phone and the constrained profile (no better than Lighthouse "Slow 4G": about 1.6 Mbps, 150 ms RTT) before the 2026-11-28 staging candidate. |
| Scale | One tenant, one school, up to 1,500 enrolments and 150 staff in the first profile; manifest table grows by tens of rows a year; signal inventory bounded by the number of enabled journeys; label cardinality bounded per signal. |
| Concurrency | Manifest transitions serialize by `(environment, sequence)` and compare-and-set on state; cohort changes serialize per cohort. |
| Availability / RPO / RTO | Admission fails closed when the registry is unavailable (activated operations stay as last verified); recovery objectives are claimed only after restore and application-recovery proof (Blueprint 1.9); agreement wording follows J-C08. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent. |
| Localisation | English only in the first profile; other planned languages remain unavailable until their human review evidence is complete; RTL/Ethiopic readiness is a design property, not an enabled locale. |
| Accessibility | WCAG 2.2 AA on every enabled screen; native equivalent semantics and 48 dp targets when a native profile exists. |
| Retention | Vercel runtime logs 1 day (platform); backend error reports planning ceiling 30 days; audit and session facts under the LB-08 schedule; no universal two-year or other default (Blueprint 4.10). |

---

## Observability & Operations

- **Logs:** structured, redacted request logs with `requestId`, method, route template, status, duration, release SHA and opaque tenant/user ids only; no client IP or raw error message (LB-26-LOG-FIELDS).
- **Metrics:** per critical journey: outcome rate, errors, latency, traffic, saturation, authorization denials, queue/cursor/reconciliation age and provider health; provider request, acceptance, authoritative outcome and reconciliation age shown separately; signal volume and drop counters (unapproved field, cardinality).
- **Traces:** spans for manifest verification (registry read, signature check, quorum, provenance) and for the claims check.
- **Alerts / SLO impact:** alert owner and runbook per signal (OPS-ALERTING-001: scripted login canary, readiness probes, heartbeats; phone reach through Pushover; backup contact for time-zone coverage); a missing-signal alert for every journey; manifest verification failures page the owner; thresholds are measured values, none invented here.
- **Audit events:** as listed under Security; searchable by authorized audit search (BP-AUDIT-SEARCH-001).
- **Runbook entries:** wrong or revoked key, key compromise, manifest rollback and emergency suspend/disable, unsupported claim found live, missing-signal triage, provider-accepted-but-unresolved, cohort change.
- **Support tooling:** platform-admin read-only manifest/cohort/transition history and receipts; support staff never see signals with protected ids.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Reconciliation / recovery |
|---------|-----------|------------------------|---------------------------|
| Registry unavailable at admission | verification error | admission denied (fail closed); active profile unchanged | retry after restore; no activation without verification |
| Network loss during a control transition | client timeout | "not confirmed", nothing queued | retry with same `intent_id`/key (INV-CONC-006) |
| Lost response after commit | retry with same key | original transition shown | idempotency record returns the committed `effect_id` |
| Concurrent transitions on one manifest | state/sequence compare-and-set | conflict with current state | re-read and decide deliberately |
| Signal pipeline drops events | missing-signal alert | dashboard shows "no data", alerting | restore pipeline; never reports healthy by absence |
| Alert provider outage | heartbeat from independent checker | owner paged by second path | fall back to stopgap canary; go-live waits if both fail (OPS-ALERTING-001) |
| Key compromise or loss | operator report / anomaly | affected role suspended | revoke via boot-root, rotate with overlap, re-admit successor manifest |
| Wrong or revoked key signed a manifest | verification | admission denied | predecessor stays in force |
| Unsupported public claim found live | claims check / report | text withdrawn or marked unavailable | corrective release; audit fact |
| Restore job green but application unrecoverable | restore rehearsal | recovery objective not claimed | rehearse application recovery, not only backup completion |
| Audit write fails | atomic transaction | transition fails closed | retry; no unaudited activation |

---

## Rollout, Migration & Feature Flags

- **Gating:** `BP-OPS-SIGNAL-001` is list A row 46 of FIRST_SCHOOL_PORTAL_V1 (draft); the other four requirements are control prerequisites that gate the profile itself and are never enabled as operations. Everything depends on ADR-007 acceptance (TRUST-R2, by 2026-11-16) and the operation catalogue (LB-09); until then activation stays locked.
- **Migration order (expand / contract):** (1) add profile, cell, budget, locale and signal-inventory tables with RLS; (2) register the boot policy and pinned key registry through the owner-controlled deployment path (D10-1/D10-2); (3) land the release guard that answers 503 on product routes until activation (Stage A target 2026-11-09, latest 2026-11-27); (4) admit the publication baseline manifest, then the STAGED first-school cohort manifest (T0+15 on 2026-12-12); (5) remove browser telemetry initializers and the web-vitals beacon (LB-26) and keep SENTRY_DSN unset until the canary passes; (6) strip public privacy/terms pages to the placeholder (J-U01) before Stage A. Each step additive first and reversible.
- **Import from existing systems:** none; existing marketing claims are inventoried and checked, not imported.
- **Flags / kill switches:** per provider, remove its environment key and redeploy; per operation, the manifest transition to SUSPENDED/REVOKED; cohort removal by emergency-disable.
- **Rollback:** transition to the predecessor manifest (anti-rollback sequence rules apply: authorized emergency lowering only); keep receipts; never delete history.

---

## Dependencies, Risks & Open Questions

| Item | Type | Mitigation / owner |
|------|------|--------------------|
| ADR-007 is Proposed; TRUST-R1 (by 2026-10-30) and TRUST-R2 (by 2026-11-16) unsigned | owner decision | owner signs receipts; independent review of the ADR edit by 2026-11-13 |
| Single-signer quorum (Q-A) and the cooling-off correction (J-U03) leave the cohort manifest without a dwell | risk | compensating controls in D10-1 as corrected; sunset 2027-06-30 |
| Graph footprint for this feature is settings code, while signals, enforcer and verifier live elsewhere | scope risk | graph maintainers; settings anchors stay in declared files, the four `BP-RELEASE-TRUST-001` anchors are new spec files under `backend/src/common/` (`new_paths`) because no declared feature owns the verifier; maintainers decide whether to declare the verifier paths |
| Named entry-level Android phone not yet bought (owner payment, by 2026-11-06) | owner action | LB-24 measurements precede the 2026-11-28 staging candidate; provisional device if country unknown by 2026-10-30 |
| School's country unknown (LB-04-FACTS) so locale/jurisdiction cells cannot be filled | owner fact | owner names the country by 2026-10-16 |
| Public marketing/privacy text still carries compliance claims | risk | J-U01 placeholder no later than Stage A (2026-11-09); counsel rewrite (LB-08-PUBLIC-TEXT) |
| Backend error reports may leak exception text | risk | seeded-canary test in the production artifact before SENTRY_DSN is set (LB-26) |
| Alerting capability test (Checkly + Pushover) not yet run | dependency | owner runs it by 2026-11-16; paid tier 2026-11-23 |
| Does the profile edit path (governed rebind) belong to this feature or to the release-authority lane? | open question | owner: product owner with LANE-RELEASE; default: release-authority lane owns manifest authoring, this feature owns the evidence and claims checks |
| Is "unavailable" shown in-product for planned languages, or are they absent? | open question | owner: product owner via OWNER-UX-001; default: absent from selectors, listed only in claims projection |
| OPEN: Should the claims projection ever be an anonymous public API route? | owner decision | owner: product owner with LB-08-PUBLIC-TEXT, before Stage A (2026-11-09); recommended default: no; authenticated route only, marketing uses a reviewed build-time snapshot |
| OPEN: provisional rate-limit values in API Requirements | owner decision | owner: release-profile approver (LB-34), before PROFILE-R1 (2026-11-06); recommended default: the stated values until measured |

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-34** (DECIDED-PENDING-EVIDENCE). Rate-limit calibration: every provisional per-operation throttle a spec introduces (04, 08, 24, 28, 29 FR-032, 44, 54, 59, 64, 68, 69 FR-012, 75, 84, 89) plus the live tiers. **Decided value:** Adopt each spec's stated value as the provisional planning value, implemented as a per-route @Throttle override read from configuration, on the shared PostgresThrottlerStorage across Vercel instances, fail-closed on counter-store failure, answering 429 with Retry-After and a neutral body. Live tiers stay short 5/1 s, medium 30/10 s, long 120/60 s. Calibration rule: after the LB-34 staging load run a value may be lowered freely and raised only by a recorded decision citing the measurement; final values are frozen in the release receipt. Named values: alumni writes 20/min per principal and 300/h per tenant (44); payroll 10/10/5 per principal per hour (29); LMS offline preload 10/h and renewals 30/h per principal (69); provider prompts 3 per payer per 10 min, 30 per tenant per min, payouts/mandates 10 per approver per hour (75); barcode lookups 60/min per principal (59). Evidence that changes it: the LB-34 staging load run (150 staff on one address, credential-stuffing test).
- **LB-04-FACTS** (OWNER-ONLY). Which real school pilots first and in which country (11, 28 Q1, 29 Q1, 62 Q2, 74, 49 Q2, 24)? **Decided value:** Owner-only fact: name the school's country by 2026-10-16 and its legal identity by 2026-10-23. Everything else (timezone, currency, language, jurisdiction, regulator) derives from it or comes from the principal. Until then no production cohort, and LB-07, LB-08, LB-29 and the cohort fields cannot finish. Stays open, owner-only.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-08-1** (DECIDED). Does the profile edit path (governed rebind) belong to feature 08 or the release-authority lane? **Decided value:** The release-authority lane owns manifest authoring and the governed rebind; feature 08 owns the evidence and claims checks.
- **O-08-2** (DECIDED). Are planned but unavailable languages shown in-product? **Decided value:** No: absent from selectors; listed only in the claims projection as not available.
- **O-08-3** (DECIDED). Should the claims projection ever be an anonymous public API route? **Decided value:** No. Authenticated route only; marketing uses a reviewed build-time snapshot and stays static (no executable operation).
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

Test pyramid for this feature. Anchor counts come from the Test Coverage Map: D1 19 `SPEC-CASE requirement-trace`; D2 19; D3 19; D4 19; D5 19 (one anchor per `ac_map` entry per task; no AC is closed by another task's evidence).

| Layer | Scope for this feature | Runner / gate |
|---|---|---|
| Unit | Claims-check matcher, budget methodology validator (device, percentile, sample/window, conditions), locale-admission rules, signal-field allow-list and cardinality bound, manifest verification primitives (key lookup, quorum counting, sequence compare, provenance inputs), DTO bounds (Jest in `backend/src/settings/**` and the D2 policy-helper spec; Vitest for the declared settings pages). | Jest (backend), Vitest (portal), `flutter test` (only where a Dart anchor exists) |
| Integration (real PostgreSQL) | Real PostgreSQL: immutable profile and manifest tables, unique `(environment, sequence)`, append-only transitions, no tenant grant on control-plane tables, audit row in the same transaction, tenant isolation for settings and signal reads. | canonical backend verification in Docker (`node scripts/canonical-backend-verification.mjs run` then `check`) |
| Contract (OpenAPI / generated clients) | OpenAPI documents the claims, budget, admission, inventory and control routes with their typed errors; control-plane routes are excluded from tenant client projections; generated TypeScript/Dart projections refreshed and fresh. | `pnpm --filter backend swagger:export`; gates [25]-[27] (OpenAPI freshness, deterministic export, Dart SDK match); TypeScript projection typecheck gate [23] |
| End-to-end (Playwright) | Seeded-canary and fault-injection checks run against the deployed staging artifact (login canary, readiness probes, heartbeat per OPS-ALERTING-001); a Playwright check that the settings pages show only evidenced claims and no analytics toggle. | Playwright chromium against a fresh production build, gate [32] |
| Device (Flutter integration) | Measurement protocol on the named entry-level Android phone and the constrained network profile (LB-24 evidence); no Flutter integration anchor in the draft profile because no native profile exists. | `flutter test` / integration_test; gate [40] and [58] when a Dart anchor exists |
| Load / performance | Manifest verification p95 under load of 20 concurrent admissions; signal ingestion within label-cardinality bounds at planning volume; thresholds replaced by measured values. | measured against the profile budgets (CLAUDE.md rule 7), thresholds are profile evidence |
| Security (authz / IDOR / isolation negative) | Wrong/unknown/revoked/expired key, insufficient or conflicting quorum, forged self-supplied key, sequence replay, unauthorized rollback, tenant token on `/control/**`, cohort widening by a tenant admin, seeded raw email/phone/IP/token in signals, analytics consent withdrawn with queued events. | Jest negative suites with two tenants and two sibling leaves; semgrep ratchet gate [8]; gate [37] (role rank is never authorization) |

Anchor files (all new test names; an existing test is never reused as an anchor):

| File | Runner | Anchors by task | Status |
|---|---|---|---|
| `backend/src/common/graph-cohort-profiles-policy-helper.spec.ts` | jest | D2: 19 | new file under a declared write path (also listed in `new_paths`) |
| `backend/src/settings/settings-integrations-ext.service.spec.ts` | jest | D3: 1 | declared write path |
| `backend/src/settings/settings-system.service.spec.ts` | jest | D3: 1 | declared write path |
| `backend/src/settings/dto/update-tenant-localization.dto.spec.ts` | jest | D3: 1 | declared write path |
| `backend/src/settings/settings-system.controller.spec.ts` | jest | D3: 10, D4: 12 | declared write path |
| `backend/src/settings/audit-logs-read.helper.spec.ts` | jest | D3: 2 | declared write path |
| `backend/src/common/release-manifest-verifier.spec.ts` | jest | D3: 4 | new file (declared in `new_paths`) |
| `apps/portal/src/pages/settings/CountryPresetPage.test.tsx` | vitest | D4: 1 | new file (declared in `new_paths`) |
| `apps/portal/src/pages/settings/LocaleSettingsPage.test.tsx` | vitest | D4: 1 | new file (declared in `new_paths`) |
| `apps/portal/src/pages/settings/PrivacySettingsPage.test.tsx` | vitest | D4: 1 | new file (declared in `new_paths`) |
| `backend/src/common/release-trust-admission.spec.ts` | jest | D4: 4 | new file (declared in `new_paths`) |
| `backend/src/common/graph-cohort-profiles-acceptance.spec.ts` | jest | D5: 19 | new file under a declared write path (also listed in `new_paths`) |

**Coverage and mutation expectation.** Mutation proof: remove the evidence check from the claims matcher, drop the percentile requirement, let an unapproved field and unbounded label through, accept an unknown key, accept an older sequence, skip the ancestry input and treat a missing signal as healthy; each must make its D3 and D5 anchor fail, then restore and watch them pass. Backend coverage gate stays 99/99/99/81 (lines/statements/functions/branches); a test that cannot fail does not count (gates [11], [34], [34b] reject assertion-free and vacuous specs; gate [44] requires a behavioural proof for an invokable subject).

**Static and structural gates that must pass:** backend lint and the `tsc` build (ts-jest is transpile-only, so type errors are not caught by unit tests; gate [6]); god-file caps (gates [1]-[4]: backend `*.service.ts` <= 200 lines, `*.controller.ts` <= 150, portal src <= 300, Flutter lib <= 200 - extract to `-helper.ts`/`-guard.ts`); no unbounded `findMany` (gate [5]); DTO runtime validation and column bounds (gates [42], [46], [54]); only applied-schema dependencies (gates [43], [52]); schema changes only via migrations (gate [55]); money and calendar semgrep rules (gates [8], [38]); spec-clause gate [41]. Run the whole mirror with `bash scripts/ci-local-gates.sh` before any claim of done.

**Canonical backend battery.** Check `docker info` first (a dead daemon gives an empty-log false green), then run the canonical backend verification and, immediately before reporting, its `check`; the receipt binds PASS to the exact HEAD and tracked/untracked backend inputs. Run the relevant section of `docs/audit/VERIFICATION.md` before marking any register entry closed.

---

## DevSecOps & Supply Chain

**STRIDE per operation group.** Rows below are the threats this feature adds beyond the platform baseline (SECURITY_SPEC, ADR-005 session boundary, ADR-006 scope).

| Operation group | Spoofing | Tampering | Repudiation | Information disclosure | Denial of service | Elevation of privilege |
|---|---|---|---|---|---|---|
| Claims and budgets | Marketing editor posing as the profile owner | Claim text edited after evidence review | Owner denies an approved claim | Draft claims leak unreleased plans | Claims check overload | Tenant admin marking a cell `EVIDENCED` |
| Locale admission | Reviewer identity forged on evidence | Translation keys changed after admission | No record of who reviewed | Review notes disclose learner data | Large message catalogue slows load | Machine translation accepted as review |
| Operational signals | Fake emitter injecting healthy signals | Label tampering to hide failures | Alert acknowledged without action | PII or secrets in labels and logs | Cardinality explosion | Analytics/replay enabled through an SDK default |
| Manifest, registry, cohort, transitions | Self-declared public key or unknown signer | Manifest bytes altered after signing | Signer denies a transition | Registry or receipts expose secrets | Replay of old manifests; verification flood | Rollback to a vulnerable release; tenant widening its own cohort |

**OWASP mapping (API Security Top 10 2023 and ASVS 4.0).**

| Item | How this feature addresses it |
|---|---|
| API1 Broken object level authorization | Manifest, cohort and profile ids are control-plane resources with server-derived scope; tenant tokens cannot address them; tenant settings resolve inside `tenant_id` (+ leaf). |
| API2 Broken authentication | Control-plane calls require platform-operator principals with step-up (MFA/elevation) per OWNER-IDENTITY-001; signatures are verified against the pinned registry, not caller data. |
| API4 Unrestricted resource consumption | Lists capped at 100; verification and claims checks rate-limited per actor; signal labels bounded. |
| API5 Broken function level authorization | Each transition is bound to a signer role (approver, emergency-suspend, emergency-disable, build-attester); no role-rank authority (gate [37]). |
| API8 Security misconfiguration | Provider keys absent rather than unused (cutover rule R7); SENTRY_DSN unset until the canary passes; CSP singular and narrow (INV-SEC-002). |
| API9 Improper inventory management | The operation catalogue is the inventory; missing or duplicate mappings fail build/startup (API-OP-AC-001). |
| ASVS V1 / V7 / V10 / V14 | Architecture and threat model, logging and error handling without sensitive data, malicious-code and supply-chain controls, configuration. |

**SAST / DAST / semgrep.** Rules touched or relied on in `.claude/semgrep/brightpath-invariants.yml`: `brightpath-tenant-scope-on-service-id-lookups`, `brightpath-tenant-scope-on-skiproles-lookups`, `brightpath-no-success-false-200-in-controllers`, `brightpath-no-unguarded-console-log`, `brightpath-no-unlocked-count-then-cascade-delete` (all five ids verified present in the rules file on 2026-10-09; `brightpath-no-unguarded-console-log` is the signal and log hygiene rule). The finding count may never exceed `.semgrep-baseline` (gate [8]); new invariants are added as rules there, not as one-off scripts. DAST: authorized active scans only against an allowlisted non-production origin (INV-SEC-019).

**Secrets and keys.** No secret, token or provider credential in code, tests, fixtures, logs or migrations (INV-SEC-001, gate [16]); test data is synthetic; any new configuration is read from the environment through the validated config module, and rotation follows OWNER-OPS-001 / OPS-KEYS-001. Private signing keys exist only on hardware tokens and KMS (ADR-007, D10-2) and never in the repository, CI logs or this feature's code; provider keys (SENTRY_DSN etc.) are absent unless a decision enables them; the alerting probe account is synthetic and its password rotates quarterly.

**Dependencies and supply chain.** Possible dependencies are owner decisions (Checkly, Pushover, Better Stack fallback, AWS KMS, YubiKey tooling) and are external services/hardware, not code dependencies; any library added for Ed25519 verification needs licence, maintenance and CVE review and a lockfile pin. Generated clients (`backend/openapi.json`, `packages/shared`, `packages/dart-sdk`) are regenerated only through the pinned scripts and never hand-edited.

**SBOM and signed-release impact.** The release manifest this feature verifies binds the dependency-graph and artifact-set digests (FR-005), so the SBOM that the release build MUST produce (no SBOM generation step exists in the repository today, verified 2026-10-09 against `.github/workflows/`; its creation is owned by [feature 80](feature-80-security-keys-supply-chain.md)) is an input whose digest MUST match the manifest's dependency-graph digest; a mismatch denies admission with `PROVENANCE_BROKEN`. The verifier itself ships inside the signed artifact and is never loaded from configuration or the database; any Ed25519/signature library it adds appears in the SBOM, passes `scripts/check-production-licenses.mjs` (INV-SEC-016) and is pinned in `pnpm-lock.yaml` in the same pull request.

**Least privilege.** The backend uses `service_role` and bypasses RLS, so least privilege is enforced in code: capability + tenant + school-leaf + resource predicates on every query, no caller-selected scope, no role-rank authority. Control-plane tables have no tenant grant and a minimal service-role grant; manifest/registry writes are append-only; the build-attester KMS role can only call `kms:Sign` from the pinned OIDC subject.

---

## Code Quality & Consistency

**Layering.** controller (thin: DTO binding, guards, capability decorator, Swagger) -> service (use case, transaction, idempotency, audit) -> helper/guard files (`-helper.ts`, `-guard.ts`, uncapped) -> Prisma with explicit `tenant_id` and school-leaf predicates. DTOs use class-validator with bounds that fit the columns they write (gate [42]) and every input binding is a runtime-validated class (gates [46], [54]). Errors use the shared error envelope and registered error codes (INV-TRUTH-009: a failed mutation has a visible outcome; no `success:false` with HTTP 200).

**Existing modules to reuse (extend, do not duplicate):**

- `backend/src/settings/settings-system.service.ts` / `.controller.ts` (system settings host for profile summary and claims projection)
- `backend/src/settings/audit-logs-read.helper.ts` and `settings-audit-logs-query.dto.ts` (authorized audit search for transitions)
- `backend/src/settings/settings-data-privacy.service.ts` (privacy stance and subprocessor list display)
- `backend/src/settings/dto/update-tenant-localization.dto.ts` (locale/timezone validation for admission)
- `backend/src/common/monitoring` and `backend/src/common/logger` (signal emission and redaction; no new logger)
- `apps/portal/src/pages/settings/CountryPresetPage.tsx`, `LocaleSettingsPage.tsx`, `PrivacySettingsPage.tsx`, `SecuritySettingsPage.tsx` (declared portal pages)

**Declared write-path footprint of the D3 task** (from `PRODUCT_DEVELOPMENT_TASKS.json`; nothing outside these paths may change): `backend/src/settings/` (21 files); `backend/src/settings/dto/` (7 files).

**New code to add:**

- `backend/src/common/graph-cohort-profiles-policy-helper.ts` (D2): pure decision functions for claim support, budget methodology, signal-field approval and manifest-input checks, no I/O
- Typed error classes and registered error codes for each refusal reason
- Claims/budget/locale/signal services split into `*-helper.ts` files to respect the 200-line service cap
- Portal component tests next to each declared page (`*.test.tsx`)
- `backend/src/common/release-manifest-verifier.ts` (pure strict verifier: schema, digests, signatures against the pinned registry, quorum, window, sequence, environment, provenance inputs; no I/O) and its admission wrapper, with `release-manifest-verifier.spec.ts` and `release-trust-admission.spec.ts`

**Naming and consistency.** Files are kebab-case with role suffixes (`*.controller.ts`, `*.service.ts`, `*-helper.ts`, `*.dto.ts`, `*.spec.ts`); DTO class names end in `Dto`; operation vocabulary is `catalogue_operation_id`, `intent_id`, `request_id`, `idempotency_key`, `effect_id` (never a bare `operation_id`); dates are school-calendar days resolved once from the tenant timezone; money (where present) is exact minor units. Web code uses MUI `sx`/`styled()` only (gate [49]); the portal uses `@brightpath/shared/api` and never calls Supabase for business data. Generated code (`backend/openapi.json`, `packages/*` generated files, `apps/portal/src/integrations/supabase/*`, `supabase/config.toml`) is never hand-edited.

- The release enforcer (the runtime operation gate) is built in the ADR-007 release-authority work and proved by the surface-contract features; this feature owns the pure manifest-verifier primitive and the bootstrap and admission proof for `BP-RELEASE-TRUST-001` and must not fork the enforcer. The verifier belongs to the ADR-007 trusted computing base: it reads no tenant business data, writes only append-only control-plane records and takes its keys from the pinned registry, never from the manifest.

---

## UX Content, Design System & Accessibility

**Design system.** Web: MUI v7 components with `sx`/`styled()` and the portal theme tokens (spacing, palette, typography); no Tailwind in new web code. Native (later profile only): Flutter Material 3 / Cupertino, no WebView. Information architecture follows `docs/architecture/ROUTE_CLASSIFICATION.md`. Profile claims appear under Settings -> Country/Locale/Privacy; platform-admin control screens (manifests, cohorts, key registry) live under `/platform/*` and are invisible to tenant users.

**Copy and microcopy.** Plain language, one idea per message, every error says what happened and what to do next, no blame, no internal codes in the visible text (codes appear only as a support reference). Registered messages for this feature:

| Situation | User-facing copy (English, draft profile) |
|---|---|
| Unavailable claim | Not yet available for your school. We only list what has been tested here. |
| Evidenced claim | Available. Tested for this school profile. |
| Budget rejected | This performance figure can't be saved. Add the device, network, percentile and sample size it was measured with. |
| Locale rejected | This language can't be switched on yet. Some login or recovery messages are not translated and reviewed. |
| Signal rejected | This field is not approved for operational signals. Remove it or ask for it to be reviewed. |
| No data | No signal received. This is not the same as healthy. |
| Verification failed | This release could not be verified. The previous release stays active. Reference: {code}. |
| Online only | You're offline. Nothing was saved. Reconnect and try again. |

**Localisation and RTL readiness.** The draft profile is English-only (OWNER-UX-001); all strings live in message catalogues keyed by id so later locales add translations without code changes; layouts use logical properties (`margin-inline`, `padding-inline`) so right-to-left scripts do not need a redesign; names, dates and numbers use locale-aware formatters with the school timezone; no string concatenation of sentence fragments. No language availability is claimed by this file.

**Responsive and low-bandwidth behaviour.** Settings pages are text-first, lazy-loaded and cursor-paged at <= 100 rows; claims projection is a single small request; no analytics or beacon requests are made by any settings page; every submit is single-flight with a same-intent retry.

**WCAG 2.2 AA checks and how they are tested.**

- Evidenced/Unavailable chips carry text and an accessible description of the evidence reference.
- Verification-failure messages are announced through a live region with the reason code in a support-reference field, not in the headline.
- Locale admission evidence records keyboard, switch and screen-reader walkthroughs for login and recovery.
- Keyboard-only walkthrough, visible focus, no focus traps in dialogs, logical tab order, target size >= 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7; the WCAG 2.2 24 x 24 px floor only as a recorded exception), contrast >= 4.5:1 text and 3:1 UI, status never by colour alone, labels and error text programmatically associated, live regions for async outcomes; verified by Vitest + Testing Library role/label queries, an axe pass in the existing Playwright accessibility spec pattern (`apps/portal/e2e/accessibility.spec.ts`), and a manual screen-reader pass recorded as profile evidence (BP-GLOBAL-AC-008).

---

## Compliance & Data Governance

**Data classes and minimisation.** Collect only what the operation needs; a field absent from the approved data inventory is not collected (FIRST_SCHOOL_PORTAL_V1 section 5 lists what V1 does not collect).

| Data class | Fields | Lawful basis / consent | Retention and deletion | Subject access / export |
|---|---|---|---|---|
| Profile and evidence | cells, budgets, device specification, locale admissions | Legitimate interest; no personal data | Versions retained for the life of the release; counsel-set period for evidence | Platform operator; school summary projection |
| Operational signals | outcome, latency, counts, state age; opaque tenant/user ids as identifiers only | Legitimate interest / security; counsel matrix (LB-08) | Vercel logs 1 day; backend error reports planning ceiling 30 days; counsel sets longer retention | Not exportable; incident scoping uses audit facts |
| Release control-plane | manifests, digests, public keys, receipts, signer role ids | Security and legal duty | Append-only; retained | Platform operator only |
| Audit facts | actor, capability, scope, outcome, reference ids | Legal duty / legitimate interest | Counsel-set audit retention | Authorized audit search |

**Lawful basis and consent.** Set by the legal and data-class matrix of the school's jurisdiction (LB-08, SECURITY_SPEC section 3); no basis, period or deadline is invented here and no real learner or staff data enters any environment, staging included, until the matrix exists. The school is the controller and BrightPath acts on its written instruction.

**Retention and deletion.** Periods are counsel-set planning values; history is retained by design (no cascading deletes of academic, financial, safeguarding or audit history); deletion periods must exceed the longest backup age-out or the procedure must purge backups on request (LB-08-RIGHTS-INCIDENT).

**Subject access, correction, restriction, erasure.** Handled manually through the school as controller in release 1 (BP-RIGHTS-* rows are list B, disabled), performed through an enabled product operation where one exists and otherwise by holding the record restricted; this is a planning assumption until counsel accepts it, not a legal conclusion.

**Cross-border transfer and processors.** Hosting regions and the subprocessor list are chosen once under LB-08-SUBPROCESSORS after counsel's transfer analysis; this feature adds no new processor (the telemetry and alerting providers named by LB-26 and OPS-ALERTING-001 are listed for counsel under LB-08-SUBPROCESSORS).

**Audit trail.** Every protected mutation writes a required, redacted audit fact atomically with the effect (BP-AUDIT-WRITE-001); audit search is authorized and scope-limited (BP-AUDIT-SEARCH-001); audit retention is a counsel-set value.

- No telemetry type is enabled without its own inventory of fields, purpose, legal basis, notice/opt-out, pseudonymization, masking, sampling, access, subprocessors, region, retention and kill switch (Blueprint 16.6); a provider SDK default never counts as approval.

---

## Documentation & Support

- **API documentation:** Swagger decorators on every controller and DTO (`@ApiOperation`, `@ApiResponse` for each typed error); `backend/openapi.json` regenerated with `pnpm --filter backend swagger:export`; generated clients refreshed through the pinned scripts; operation entries carry the `catalogue_operation_id` once LB-09 assigns it.
- Operator guide: reading the claims projection, recording a budget with its method, admitting a locale.
- Release runbooks: manifest admission, emergency suspend/disable, key compromise, rollback, claims-check failure.
- Alert runbooks per signal with owner, expected causes, containment and recovery.
- Admin note: telemetry stance (what leaves, retention, kill switch) for the school's privacy notice, supplied to counsel (LB-08).
- **Release notes and living references:** release note entry stating the enabled/disabled state under the active release profile (never an availability claim beyond the profile); `docs/architecture/RBAC.md` and the route/operation inventory updated when capabilities or routes change; register cells changed only through the governed rebind.
- **Support routes:** the school administrator contacts the BrightPath operator through the controlled-release support channel defined with OWNER-OPS-001; operator runbooks above are the escalation path; support staff see operation metadata, never protected content.

---

## Blueprint Reconciliation

BLUEPRINT.md spans behind this feature are section 1.7 (L282-300, reach, performance, accessibility), 1.8 (L311-316, branches and promotion), 1.9 (L324-330, production evidence), 3.10 (L829-833, tenancy signals), 4.10 (L1390-1406, security telemetry), 6.7 (L1610-1620), 8.6 (L1988-2000), 9.9 (L2223-2229), 12.1 (L2574-2590, profile model), 12.3 (L2636-2649, localization), 12.4 (L2651-2658, constrained device envelope), 14.2 (L3054-3065, release envelope and bootstrap), 15.7 (L3455-3464, telemetry inventories), 16.6 (L3676-3684), 16.9 (L3739-3745) and 17.13 (L3976-3982), reconciled as 21 ACCEPTED candidates (BP-CAND-0022, 0023, 0024, 0025, 0027, 0099, 0157, 0159, 0189, 0245, 0280, 0334, 0384, 0433, 0455, 0463, 0492). All spans are NORMATIVE; canonical Blueprint admission (`INV-VERIFY-056`) is still pending, so nothing here is canonically approved.

| Candidate | Reviewed outcome | Blueprint spans | Disposition | Requirements in this feature |
|---|---|---|---|---|
| BP-CAND-0022 | Broad African reach is preserved without false availability claims. | BP-SPAN-0037 (BLUEPRINT.md L282-287, 1.7 Performance, accessibility and regional reach) | ACCEPTED | `BP-BLUEPRINT-0022-001` |
| BP-CAND-0023 | Performance claims reflect obtainable devices and realistic adverse networks. | BP-SPAN-0038 (BLUEPRINT.md L287-294, 1.7 Performance, accessibility and regional reach); BP-SPAN-0535 (BLUEPRINT.md L2651-2658, 12.4 Constrained-device and connectivity envelope) | ACCEPTED | `BP-BLUEPRINT-0023-001` |
| BP-CAND-0024 | Enabled locales and accessibility cover complete critical journeys. | BP-SPAN-0039 (BLUEPRINT.md L294-300, 1.7 Performance, accessibility and regional reach); BP-SPAN-0531 (BLUEPRINT.md L2636-2641, 12.3 Localization and cultural fit); BP-SPAN-0533 (BLUEPRINT.md L2645-2649, 12.3 Localization and cultural fit) | ACCEPTED | `BP-BLUEPRINT-0024-001` |
| BP-CAND-0027 | Operators detect failing user outcomes and can restore usable service. | BP-SPAN-0045 (BLUEPRINT.md L324-330, 1.9 Production evidence and ownership) | ACCEPTED | `BP-OPS-SIGNAL-001` |
| BP-CAND-0099 | Tenancy faults yield actionable privacy-safe operations signals. | BP-SPAN-0151 (BLUEPRINT.md L829-833, 3.10 Required conformance evidence) | ACCEPTED | `BP-OPS-SIGNAL-001` |
| BP-CAND-0157 | Security telemetry minimizes identifiers and respects data-class retention. | BP-SPAN-0254 (BLUEPRINT.md L1390-1395, 4.10 Authentication Security Controls) | ACCEPTED | `BP-OPS-SIGNAL-001` |
| BP-CAND-0159 | Security actions emit durable redacted outcomes with operational recovery. | BP-SPAN-0256 (BLUEPRINT.md L1401-1406, 4.10 Authentication Security Controls) | ACCEPTED | `BP-OPS-SIGNAL-001` |
| BP-CAND-0189 | Academic correctness has measurable independent adverse evidence. | BP-SPAN-0310 (BLUEPRINT.md L1610-1620, 6.7 Required evidence) | ACCEPTED | `BP-OPS-SIGNAL-001` |
| BP-CAND-0245 | HR/payroll acceptance detects privacy, bias, money and recovery defects. | BP-SPAN-0387 (BLUEPRINT.md L1988-2000, 8.6 Required acceptance evidence before activation) | ACCEPTED | `BP-OPS-SIGNAL-001` |
| BP-CAND-0280 | Finance observability separates uncertain value from successful effects. | BP-SPAN-0438 (BLUEPRINT.md L2223-2229, 9.9 Required acceptance and production evidence) | ACCEPTED | `BP-OPS-SIGNAL-001` |
| BP-CAND-0433 | Separate operational telemetry, product analytics, crash diagnostics and session replay authority. | BP-SPAN-0677 (BLUEPRINT.md L3455-3464, 15.7 Durable audit and observability) | ACCEPTED | `BP-OPS-SIGNAL-001` |
| BP-CAND-0455 | Approve separate bounded data inventories for analytics, crash, operations and replay. | BP-SPAN-0717 (BLUEPRINT.md L3676-3684, 16.6 Analytics, error and support providers) | ACCEPTED | `BP-OPS-SIGNAL-001` |
| BP-CAND-0463 | Observe provider request, acceptance, outcome and reconciliation age separately. | BP-SPAN-0728 (BLUEPRINT.md L3739-3745, 16.9 Integration acceptance) | ACCEPTED | `BP-OPS-SIGNAL-001` |
| BP-CAND-0492 | Measure workflow outcome and state age with private signals and rehearsed recovery. | BP-SPAN-0773 (BLUEPRINT.md L3976-3982, 17.13 Conformance proof) | ACCEPTED | `BP-OPS-SIGNAL-001` |
| BP-CAND-0025 | Promotion preserves reviewed ancestry and integration history. | BP-SPAN-0042 (BLUEPRINT.md L311-316, 1.8 Build, branches and artifact promotion) | ACCEPTED | `BP-RELEASE-TRUST-001` |
| BP-CAND-0334 | Release profiles bind versioned policy and operating subprofiles. | BP-SPAN-0520 (BLUEPRINT.md L2574-2590, 12.1 Proposed versioned profile model) | ACCEPTED | `BP-RELEASE-TRUST-001` |
| BP-CAND-0384 | Define a finite non-recursive signed release bootstrap with key compromise and anti-rollback recovery. | BP-SPAN-0606 (BLUEPRINT.md L3054-3065, 14.2 Proposed publication and release envelope (ADR-007 not accepted)) | ACCEPTED | `BP-RELEASE-TRUST-001` |

### Contradictions and resolutions

| # | BLUEPRINT.md statement / PRODUCT_SPEC position | Conflict with | Resolution | Status |
|---|---|---|---|---|
| 1 | Blueprint 1.7: the reach objective includes 54 countries but "is not a claim that every country/locale/provider is currently supported"; the first production profile is an owner decision. | Marketing and legal pages: the live privacy page asserts compliance with POPIA, NDPR/NDPA, the Kenya Data Protection Act and the Malabo Convention and names an operator entity no repository fact shows exists (LB-08-PUBLIC-TEXT). | Public text is checked against profile cells (INV-TRUTH-028); the claim-bearing bodies are stripped to a placeholder no later than Stage A (J-U01) and replaced only by counsel's text. | RESOLVED (decision) ; implementation pending / OPEN: LB-08-PUBLIC-TEXT |
| 2 | Blueprint 1.7 and 12.4: budgets need named physical devices, percentile, sample/window and conditions; "3G" or a dated device label is not evidence. | OWNER-UX-001-Q1: no numeric budget is set now; thresholds are frozen from measurement on one entry-level Android phone (at most 3 GB RAM) bought by 2026-11-06 under a profile no better than Slow 4G. | Consistent: the criterion is the measurement method, the values are open until LB-24 evidence. | RESOLVED (method) / OPEN: measured thresholds (LB-24) |
| 3 | Blueprint 1.7 and 12.3 list English, French, Swahili, Arabic, Hausa, Yoruba and Amharic as planned candidates with RTL and script requirements. | OWNER-UX-001-Q1: English only in the first profile. | Only English is admissible; every other language stays unavailable until its human review evidence is complete; RTL/script checks are design-readiness, enabled only with a locale. | RESOLVED |
| 4 | Blueprint 15.7 and 16.6: operational telemetry, product analytics, crash diagnostics and session replay are separately approved inventories. | LB-26: only Vercel runtime logs and scrubbed backend error reports (after a seeded-canary test) are allowed; no browser Sentry, PostHog, replay, LogRocket, Datadog or Bugsnag; the web-vitals beacon is removed. | Consistent; one telemetry type never enables another; kill switch per provider = remove its environment key and redeploy. | RESOLVED (decision); implementation pending |
| 5 | Blueprint 14.2: ADR-007 is Proposed; a non-recursive pinned bootstrap and anti-rollback rules must be accepted before activation exists. | LB-10 D10-1..D10-9 and ADR-007-A1..A7 were decided by the delegated session, not by the owner; LB-10-ACCEPT requires TRUST-R1/R2 signatures; D10-1 correction J-U03 redefines the cooling-off. | This file specifies the verification criteria (BP-RELEASE-AC-006 and the three Blueprint ACs) and treats no key, quorum or role as established until the receipts exist. | OPEN: TRUST-R1 (2026-10-30), TRUST-R2 (2026-11-16) |
| 6 | Blueprint 1.8: dev/main promotion preserves reviewed ancestry; a manifest cannot bypass branch/ruleset/CI provenance. | ADR-004 and `docs/ops/BRANCHING_STRATEGY.md` (INV-VERIFY-050) define the topology; local branch names do not prove GitHub rulesets. | Ancestry and build/CI receipts are verified inputs to admission, not manifest-signer assertions. | RESOLVED (design) |
| 7 | CLAUDE.md: PWA is a profile-approved supplemental surface and native apps are the primary phone product. | OWNER-UX-001-Q1 / LB-18: portal only, online-only, no service worker; PWA mode off. | Profile cells for PWA, native and offline are `UNAVAILABLE` in FIRST_SCHOOL_PORTAL_V1; no claim is made for them. | RESOLVED |
| 8 | Candidates are shared by several requirements (for example BP-CAND-0027 across signal ACs). | PRODUCT_DEVELOPMENT_PLAN: each phase requires its own evidence and cannot close another phase. | One scenario per AC with its own anchor in every task. | RESOLVED |

---

## Acceptance Criteria (Gherkin)

### US-08.1 — Preserve broad African reach without false availability claims

#### Scenario: Reach claims: availability claims match evidenced profile cells (`BP-BLUEPRINT-0022-AC-001`, `BP-BLUEPRINT-0022-001`)
*   **Given** a set of public or in-product availability statements and the evidenced cells of the active release profile
*   **When** the following case is exercised: Compare public availability to actual evidenced profile cells
*   **Then** missing cells stay unavailable while all 54 countries and institution/workflow families remain in engineering scope

---

### US-08.2 — Ground every performance claim in named physical devices and adverse networks

#### Scenario: Performance claims: budgets require device, percentile, sample window and conditions (`BP-BLUEPRINT-0023-AC-001`, `BP-BLUEPRINT-0023-001`)
*   **Given** a target profile proposal and a set of named physical devices and constrained networks
*   **When** the following case is exercised: Measure startup/interaction/API/payload/memory/battery/storage/sync on named physical devices with percentile, sample/window and network/power/storage conditions
*   **Then** missing methodology invalidates a budget claim

---

### US-08.3 — Admit a locale only when its critical journeys are complete and accessible

#### Scenario: Locale and accessibility admission: RTL, glyphs, long names, scale and assistive technology across login and recovery (`BP-BLUEPRINT-0024-AC-001`, `BP-BLUEPRINT-0024-001`)
*   **Given** a locale proposed for a release profile and its complete login and recovery journeys
*   **When** the following case is exercised: Exercise RTL, script glyphs, long localized names, scale, keyboard/switch/screen reader and 48dp native targets across login and recovery
*   **Then** untranslated critical text fails locale admission

---

### US-08.4 — Emit, retain and alert on one approved operational signal

#### Scenario: Operational signal: correct unit and outcome, redaction, bounded labels, missing-signal detection, owner/runbook and retention (`BP-OPS-SIGNAL-AC-001`, `BP-OPS-SIGNAL-001`)
*   **Given** a critical journey with an approved operational-signal inventory, a named alert owner and a runbook
*   **When** the journey runs, fails or is fault-injected, and its signal is emitted, retained or alerted
*   **Then** exact-artifact semantic test plus PII/secret/cardinality mutation proves correct unit/outcome, redaction, bounded labels, missing-signal detection, alert owner/runbook and retention

#### Scenario: Operational signal: Operators detect failing user outcomes and can restore usable service (`BP-BLUEPRINT-0027-R02-AC-001`, `BP-OPS-SIGNAL-001`)
*   **Given** a critical journey with an approved operational-signal inventory, a named alert owner and a runbook
*   **When** the following case is exercised: Inject queue delay, provider outage and restore corruption
*   **Then** alert with bounded redacted fields and demonstrate application recovery, not merely a successful backup job

#### Scenario: Operational signal: Tenancy faults yield actionable privacy-safe operations signals (`BP-BLUEPRINT-0099-R01-AC-001`, `BP-OPS-SIGNAL-001`)
*   **Given** a critical journey with an approved operational-signal inventory, a named alert owner and a runbook
*   **When** the following case is exercised: Inject missing-scope, delayed provisioning, held quota and exceptional support cases
*   **Then** each emits bounded category/age signal and routes to its named recovery owner without protected IDs

#### Scenario: Operational signal: Security telemetry minimizes identifiers and respects data-class retention (`BP-BLUEPRINT-0157-R01-AC-001`, `BP-OPS-SIGNAL-001`)
*   **Given** a critical journey with an approved operational-signal inventory, a named alert owner and a runbook
*   **When** the following case is exercised: Emit login/recovery events with seeded raw email/phone/IP/token
*   **Then** only approved transformed fields survive
*   **And** expiry follows the selected data-class schedule, not a fixed two-year default

#### Scenario: Operational signal: Security actions emit durable redacted outcomes with operational recovery (`BP-BLUEPRINT-0159-R02-AC-001`, `BP-OPS-SIGNAL-001`)
*   **Given** a critical journey with an approved operational-signal inventory, a named alert owner and a runbook
*   **When** the following case is exercised: Inject audit/telemetry failure across login, invite, recovery, factor and elevation
*   **Then** required audit blocks reversible transition and missing operational signal cannot report healthy

#### Scenario: Operational signal: Academic correctness has measurable independent adverse evidence (`BP-BLUEPRINT-0189-R01-AC-001`, `BP-OPS-SIGNAL-001`)
*   **Given** a critical journey with an approved operational-signal inventory, a named alert owner and a runbook
*   **When** the following case is exercised: Use independently computed decimal/rounding oracle, wrong-school fixtures, stale policy, forbidden self-approval and partial-render mutations
*   **Then** each must fail its exact boundary before restored success

#### Scenario: Operational signal: HR/payroll acceptance detects privacy, bias, money and recovery defects (`BP-BLUEPRINT-0245-R01-AC-001`, `BP-OPS-SIGNAL-001`)
*   **Given** a critical journey with an approved operational-signal inventory, a named alert owner and a runbook
*   **When** independent fixtures mutate protected-field screening, reviewer conflict, effective-time revocation, exact rounding, duplicate partial bank export and payslip scope
*   **Then** each mutation fails before restored success
*   **And** manual recovery is rehearsed

#### Scenario: Operational signal: Finance observability separates uncertain value from successful effects (`BP-BLUEPRINT-0280-R01-AC-001`, `BP-OPS-SIGNAL-001`)
*   **Given** a critical journey with an approved operational-signal inventory, a named alert owner and a runbook
*   **When** a synthetic indeterminate payment and a callback authentication failure are injected
*   **Then** distinct redacted owned alerts fire for the indeterminate payment and for the callback authentication failure
*   **And** a sandbox or a green UI cannot yield a live settlement readiness receipt

#### Scenario: Operational signal: Approve separate bounded data inventories for analytics, crash, operations and replay (`BP-BLUEPRINT-0455-R03-AC-001`, `BP-OPS-SIGNAL-001`)
*   **Given** a critical journey with an approved operational-signal inventory, a named alert owner and a runbook
*   **When** the following case is exercised: Withdraw analytics consent while a device has queued events
*   **Then** replay obeys the distinct approved event inventory, retention and kill switch rather than the SDK default

#### Scenario: Operational signal: Observe provider request, acceptance, outcome and reconciliation age separately (`BP-BLUEPRINT-0463-AC-001`, `BP-OPS-SIGNAL-001`)
*   **Given** a critical journey with an approved operational-signal inventory, a named alert owner and a runbook
*   **When** the following case is exercised: Simulate provider acceptance without final outcome
*   **Then** the dashboard shows request/acceptance separately and alerts on unresolved reconciliation age rather than reporting completion

#### Scenario: Operational signal: Measure workflow outcome and state age with private signals and rehearsed recovery (`BP-BLUEPRINT-0492-AC-001`, `BP-OPS-SIGNAL-001`)
*   **Given** a critical journey with an approved operational-signal inventory, a named alert owner and a runbook
*   **When** the following case is exercised: Leave an indeterminate workflow without a state-age alert or recovery owner
*   **Then** it cannot become complete from a successful HTTP response alone

#### Scenario: Operational signal: Separate operational telemetry, product analytics, crash diagnostics and session replay authority (`BP-BLUEPRINT-0433-FRESH028-AC-001`, `BP-OPS-SIGNAL-001`)
*   **Given** a critical journey with an approved operational-signal inventory, a named alert owner and a runbook
*   **When** only the exact operational signal inventory is approved, a valid bounded latency/outcome signal is emitted, and unapproved fields, excessive label cardinality and a wrong artifact identity are submitted
*   **Then** a valid bounded latency/outcome signal is accepted
*   **And** unapproved fields, excessive label cardinality and a wrong artifact identity are rejected
*   **And** analytics, crash and replay remain independently disabled and cannot borrow that approval

---

### US-08.5 — Verify a release manifest against a pinned trust registry

#### Scenario: Release trust: wrong, unknown, revoked or expired keys, quorum, replay, rollback, rotation and compromise tests (`BP-RELEASE-AC-006`, `BP-RELEASE-TRUST-001`)
*   **Given** a release manifest, a pinned authorized-key registry outside caller control, protected-branch and CI provenance, and a profile
*   **When** trust verification is exercised with wrong, unknown, revoked and expired keys, insufficient or conflicting quorum, forged self-supplied keys, sequence replay, emergency lowering, unauthorized rollback, key rotation overlap, compromise and loss
*   **Then** wrong, unknown, revoked and expired keys, insufficient or conflicting quorum, forged self-supplied keys and sequence replay each deny activation
*   **And** only authorized emergency lowering may lower a sequence and an unauthorized rollback is denied
*   **And** key rotation overlap, compromise and loss are covered by tests
*   **And** protected-branch ancestry and build/CI receipts are verified as inputs rather than asserted by the manifest signer

#### Scenario: Release trust: Promotion preserves reviewed ancestry and integration history (`BP-BLUEPRINT-0025-R01-AC-001`, `BP-RELEASE-TRUST-001`)
*   **Given** a release manifest, a pinned authorized-key registry outside caller control, protected-branch and CI provenance, and a profile
*   **When** a release with correct binaries but broken dev-to-main merge ancestry or a missing main-to-dev reconciliation is presented for provenance admission
*   **Then** the release fails provenance admission

#### Scenario: Release trust: Release profiles bind versioned policy and operating subprofiles (`BP-BLUEPRINT-0334-R02-AC-001`, `BP-RELEASE-TRUST-001`)
*   **Given** a release manifest, a pinned authorized-key registry outside caller control, protected-branch and CI provenance, and a profile
*   **When** a profile missing a jurisdiction, institution, locale, device, identity, provider or journey/data owner binding is presented for activation
*   **Then** the profile cannot activate
*   **And** signed bytes and exact operation/artifact membership remain required

#### Scenario: Release trust: Define a finite non-recursive signed release bootstrap with key compromise and anti-rollback recovery (`BP-BLUEPRINT-0384-R02-AC-001`, `BP-RELEASE-TRUST-001`)
*   **Given** a release manifest, a pinned authorized-key registry outside caller control, protected-branch and CI provenance, and a profile
*   **When** bootstrap loads the trusted key registry without an enabled business profile and is presented an unknown key, insufficient quorum and an older manifest generation
*   **Then** bootstrap loads the trusted key registry without first needing an enabled business profile
*   **And** the unknown key, the insufficient quorum and the older manifest generation each deny activation

---

---

## Test Coverage Map

One row per `ac_map` entry of every graph task (anchors are mirrored in `features/anchors/BPA-COHORT-PROFILES.json`). `SPEC-CASE requirement-trace` is the only anchor kind allowed for the D1 specification task. Every D2-D5 anchor names a new test case that proves the whole criterion; the existing specs in the declared files cover legacy behaviour and, at most, fragments of a criterion, so none is reused as an anchor. Test name convention: `describe("<FID> <Dn>")` + `it("<AC id>: <scenario title>")`.

| Scenario | Task | Requirement | AC | Executable anchor |
|---|---|---|---|---|
| Reach claims: availability claims match evidenced profile cells | D1 | `BP-BLUEPRINT-0022-001` | `BP-BLUEPRINT-0022-AC-001` | `SPEC-CASE requirement-trace` |
| Performance claims: budgets require device, percentile, sample window and conditions | D1 | `BP-BLUEPRINT-0023-001` | `BP-BLUEPRINT-0023-AC-001` | `SPEC-CASE requirement-trace` |
| Locale and accessibility admission: RTL, glyphs, long names, scale and assistive technology across login and recovery | D1 | `BP-BLUEPRINT-0024-001` | `BP-BLUEPRINT-0024-AC-001` | `SPEC-CASE requirement-trace` |
| Operational signal: correct unit and outcome, redaction, bounded labels, missing-signal detection, owner/runbook and retention | D1 | `BP-OPS-SIGNAL-001` | `BP-OPS-SIGNAL-AC-001` | `SPEC-CASE requirement-trace` |
| Operational signal: Operators detect failing user outcomes and can restore usable service | D1 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0027-R02-AC-001` | `SPEC-CASE requirement-trace` |
| Operational signal: Tenancy faults yield actionable privacy-safe operations signals | D1 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0099-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Operational signal: Security telemetry minimizes identifiers and respects data-class retention | D1 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0157-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Operational signal: Security actions emit durable redacted outcomes with operational recovery | D1 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0159-R02-AC-001` | `SPEC-CASE requirement-trace` |
| Operational signal: Academic correctness has measurable independent adverse evidence | D1 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0189-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Operational signal: HR/payroll acceptance detects privacy, bias, money and recovery defects | D1 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0245-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Operational signal: Finance observability separates uncertain value from successful effects | D1 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0280-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Operational signal: Approve separate bounded data inventories for analytics, crash, operations and replay | D1 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0455-R03-AC-001` | `SPEC-CASE requirement-trace` |
| Operational signal: Observe provider request, acceptance, outcome and reconciliation age separately | D1 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0463-AC-001` | `SPEC-CASE requirement-trace` |
| Operational signal: Measure workflow outcome and state age with private signals and rehearsed recovery | D1 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0492-AC-001` | `SPEC-CASE requirement-trace` |
| Operational signal: Separate operational telemetry, product analytics, crash diagnostics and session replay authority | D1 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0433-FRESH028-AC-001` | `SPEC-CASE requirement-trace` |
| Release trust: wrong, unknown, revoked or expired keys, quorum, replay, rollback, rotation and compromise tests | D1 | `BP-RELEASE-TRUST-001` | `BP-RELEASE-AC-006` | `SPEC-CASE requirement-trace` |
| Release trust: Promotion preserves reviewed ancestry and integration history | D1 | `BP-RELEASE-TRUST-001` | `BP-BLUEPRINT-0025-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Release trust: Release profiles bind versioned policy and operating subprofiles | D1 | `BP-RELEASE-TRUST-001` | `BP-BLUEPRINT-0334-R02-AC-001` | `SPEC-CASE requirement-trace` |
| Release trust: Define a finite non-recursive signed release bootstrap with key compromise and anti-rollback recovery | D1 | `BP-RELEASE-TRUST-001` | `BP-BLUEPRINT-0384-R02-AC-001` | `SPEC-CASE requirement-trace` |
| Reach claims: availability claims match evidenced profile cells | D2 | `BP-BLUEPRINT-0022-001` | `BP-BLUEPRINT-0022-AC-001` | `JEST-CASE backend/src/common/graph-cohort-profiles-policy-helper.spec.ts::BPA-COHORT-PROFILES D2 BP-BLUEPRINT-0022-AC-001: Reach claims: availability claims match evidenced profile cells` |
| Performance claims: budgets require device, percentile, sample window and conditions | D2 | `BP-BLUEPRINT-0023-001` | `BP-BLUEPRINT-0023-AC-001` | `JEST-CASE backend/src/common/graph-cohort-profiles-policy-helper.spec.ts::BPA-COHORT-PROFILES D2 BP-BLUEPRINT-0023-AC-001: Performance claims: budgets require device, percentile, sample window and conditions` |
| Locale and accessibility admission: RTL, glyphs, long names, scale and assistive technology across login and recovery | D2 | `BP-BLUEPRINT-0024-001` | `BP-BLUEPRINT-0024-AC-001` | `JEST-CASE backend/src/common/graph-cohort-profiles-policy-helper.spec.ts::BPA-COHORT-PROFILES D2 BP-BLUEPRINT-0024-AC-001: Locale and accessibility admission: RTL, glyphs, long names, scale and assistive technology across login and recovery` |
| Operational signal: correct unit and outcome, redaction, bounded labels, missing-signal detection, owner/runbook and retention | D2 | `BP-OPS-SIGNAL-001` | `BP-OPS-SIGNAL-AC-001` | `JEST-CASE backend/src/common/graph-cohort-profiles-policy-helper.spec.ts::BPA-COHORT-PROFILES D2 BP-OPS-SIGNAL-AC-001: Operational signal: correct unit and outcome, redaction, bounded labels, missing-signal detection, owner/runbook and retention` |
| Operational signal: Operators detect failing user outcomes and can restore usable service | D2 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0027-R02-AC-001` | `JEST-CASE backend/src/common/graph-cohort-profiles-policy-helper.spec.ts::BPA-COHORT-PROFILES D2 BP-BLUEPRINT-0027-R02-AC-001: Operational signal: Operators detect failing user outcomes and can restore usable service` |
| Operational signal: Tenancy faults yield actionable privacy-safe operations signals | D2 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0099-R01-AC-001` | `JEST-CASE backend/src/common/graph-cohort-profiles-policy-helper.spec.ts::BPA-COHORT-PROFILES D2 BP-BLUEPRINT-0099-R01-AC-001: Operational signal: Tenancy faults yield actionable privacy-safe operations signals` |
| Operational signal: Security telemetry minimizes identifiers and respects data-class retention | D2 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0157-R01-AC-001` | `JEST-CASE backend/src/common/graph-cohort-profiles-policy-helper.spec.ts::BPA-COHORT-PROFILES D2 BP-BLUEPRINT-0157-R01-AC-001: Operational signal: Security telemetry minimizes identifiers and respects data-class retention` |
| Operational signal: Security actions emit durable redacted outcomes with operational recovery | D2 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0159-R02-AC-001` | `JEST-CASE backend/src/common/graph-cohort-profiles-policy-helper.spec.ts::BPA-COHORT-PROFILES D2 BP-BLUEPRINT-0159-R02-AC-001: Operational signal: Security actions emit durable redacted outcomes with operational recovery` |
| Operational signal: Academic correctness has measurable independent adverse evidence | D2 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0189-R01-AC-001` | `JEST-CASE backend/src/common/graph-cohort-profiles-policy-helper.spec.ts::BPA-COHORT-PROFILES D2 BP-BLUEPRINT-0189-R01-AC-001: Operational signal: Academic correctness has measurable independent adverse evidence` |
| Operational signal: HR/payroll acceptance detects privacy, bias, money and recovery defects | D2 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0245-R01-AC-001` | `JEST-CASE backend/src/common/graph-cohort-profiles-policy-helper.spec.ts::BPA-COHORT-PROFILES D2 BP-BLUEPRINT-0245-R01-AC-001: Operational signal: HR/payroll acceptance detects privacy, bias, money and recovery defects` |
| Operational signal: Finance observability separates uncertain value from successful effects | D2 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0280-R01-AC-001` | `JEST-CASE backend/src/common/graph-cohort-profiles-policy-helper.spec.ts::BPA-COHORT-PROFILES D2 BP-BLUEPRINT-0280-R01-AC-001: Operational signal: Finance observability separates uncertain value from successful effects` |
| Operational signal: Approve separate bounded data inventories for analytics, crash, operations and replay | D2 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0455-R03-AC-001` | `JEST-CASE backend/src/common/graph-cohort-profiles-policy-helper.spec.ts::BPA-COHORT-PROFILES D2 BP-BLUEPRINT-0455-R03-AC-001: Operational signal: Approve separate bounded data inventories for analytics, crash, operations and replay` |
| Operational signal: Observe provider request, acceptance, outcome and reconciliation age separately | D2 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0463-AC-001` | `JEST-CASE backend/src/common/graph-cohort-profiles-policy-helper.spec.ts::BPA-COHORT-PROFILES D2 BP-BLUEPRINT-0463-AC-001: Operational signal: Observe provider request, acceptance, outcome and reconciliation age separately` |
| Operational signal: Measure workflow outcome and state age with private signals and rehearsed recovery | D2 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0492-AC-001` | `JEST-CASE backend/src/common/graph-cohort-profiles-policy-helper.spec.ts::BPA-COHORT-PROFILES D2 BP-BLUEPRINT-0492-AC-001: Operational signal: Measure workflow outcome and state age with private signals and rehearsed recovery` |
| Operational signal: Separate operational telemetry, product analytics, crash diagnostics and session replay authority | D2 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0433-FRESH028-AC-001` | `JEST-CASE backend/src/common/graph-cohort-profiles-policy-helper.spec.ts::BPA-COHORT-PROFILES D2 BP-BLUEPRINT-0433-FRESH028-AC-001: Operational signal: Separate operational telemetry, product analytics, crash diagnostics and session replay authority` |
| Release trust: wrong, unknown, revoked or expired keys, quorum, replay, rollback, rotation and compromise tests | D2 | `BP-RELEASE-TRUST-001` | `BP-RELEASE-AC-006` | `JEST-CASE backend/src/common/graph-cohort-profiles-policy-helper.spec.ts::BPA-COHORT-PROFILES D2 BP-RELEASE-AC-006: Release trust: wrong, unknown, revoked or expired keys, quorum, replay, rollback, rotation and compromise tests` |
| Release trust: Promotion preserves reviewed ancestry and integration history | D2 | `BP-RELEASE-TRUST-001` | `BP-BLUEPRINT-0025-R01-AC-001` | `JEST-CASE backend/src/common/graph-cohort-profiles-policy-helper.spec.ts::BPA-COHORT-PROFILES D2 BP-BLUEPRINT-0025-R01-AC-001: Release trust: Promotion preserves reviewed ancestry and integration history` |
| Release trust: Release profiles bind versioned policy and operating subprofiles | D2 | `BP-RELEASE-TRUST-001` | `BP-BLUEPRINT-0334-R02-AC-001` | `JEST-CASE backend/src/common/graph-cohort-profiles-policy-helper.spec.ts::BPA-COHORT-PROFILES D2 BP-BLUEPRINT-0334-R02-AC-001: Release trust: Release profiles bind versioned policy and operating subprofiles` |
| Release trust: Define a finite non-recursive signed release bootstrap with key compromise and anti-rollback recovery | D2 | `BP-RELEASE-TRUST-001` | `BP-BLUEPRINT-0384-R02-AC-001` | `JEST-CASE backend/src/common/graph-cohort-profiles-policy-helper.spec.ts::BPA-COHORT-PROFILES D2 BP-BLUEPRINT-0384-R02-AC-001: Release trust: Define a finite non-recursive signed release bootstrap with key compromise and anti-rollback recovery` |
| Reach claims: availability claims match evidenced profile cells | D3 | `BP-BLUEPRINT-0022-001` | `BP-BLUEPRINT-0022-AC-001` | `JEST-CASE backend/src/settings/settings-integrations-ext.service.spec.ts::BPA-COHORT-PROFILES D3 BP-BLUEPRINT-0022-AC-001: Reach claims: availability claims match evidenced profile cells` |
| Performance claims: budgets require device, percentile, sample window and conditions | D3 | `BP-BLUEPRINT-0023-001` | `BP-BLUEPRINT-0023-AC-001` | `JEST-CASE backend/src/settings/settings-system.service.spec.ts::BPA-COHORT-PROFILES D3 BP-BLUEPRINT-0023-AC-001: Performance claims: budgets require device, percentile, sample window and conditions` |
| Locale and accessibility admission: RTL, glyphs, long names, scale and assistive technology across login and recovery | D3 | `BP-BLUEPRINT-0024-001` | `BP-BLUEPRINT-0024-AC-001` | `JEST-CASE backend/src/settings/dto/update-tenant-localization.dto.spec.ts::BPA-COHORT-PROFILES D3 BP-BLUEPRINT-0024-AC-001: Locale and accessibility admission: RTL, glyphs, long names, scale and assistive technology across login and recovery` |
| Operational signal: correct unit and outcome, redaction, bounded labels, missing-signal detection, owner/runbook and retention | D3 | `BP-OPS-SIGNAL-001` | `BP-OPS-SIGNAL-AC-001` | `JEST-CASE backend/src/settings/settings-system.controller.spec.ts::BPA-COHORT-PROFILES D3 BP-OPS-SIGNAL-AC-001: Operational signal: correct unit and outcome, redaction, bounded labels, missing-signal detection, owner/runbook and retention` |
| Operational signal: Operators detect failing user outcomes and can restore usable service | D3 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0027-R02-AC-001` | `JEST-CASE backend/src/settings/settings-system.controller.spec.ts::BPA-COHORT-PROFILES D3 BP-BLUEPRINT-0027-R02-AC-001: Operational signal: Operators detect failing user outcomes and can restore usable service` |
| Operational signal: Tenancy faults yield actionable privacy-safe operations signals | D3 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0099-R01-AC-001` | `JEST-CASE backend/src/settings/settings-system.controller.spec.ts::BPA-COHORT-PROFILES D3 BP-BLUEPRINT-0099-R01-AC-001: Operational signal: Tenancy faults yield actionable privacy-safe operations signals` |
| Operational signal: Security telemetry minimizes identifiers and respects data-class retention | D3 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0157-R01-AC-001` | `JEST-CASE backend/src/settings/audit-logs-read.helper.spec.ts::BPA-COHORT-PROFILES D3 BP-BLUEPRINT-0157-R01-AC-001: Operational signal: Security telemetry minimizes identifiers and respects data-class retention` |
| Operational signal: Security actions emit durable redacted outcomes with operational recovery | D3 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0159-R02-AC-001` | `JEST-CASE backend/src/settings/audit-logs-read.helper.spec.ts::BPA-COHORT-PROFILES D3 BP-BLUEPRINT-0159-R02-AC-001: Operational signal: Security actions emit durable redacted outcomes with operational recovery` |
| Operational signal: Academic correctness has measurable independent adverse evidence | D3 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0189-R01-AC-001` | `JEST-CASE backend/src/settings/settings-system.controller.spec.ts::BPA-COHORT-PROFILES D3 BP-BLUEPRINT-0189-R01-AC-001: Operational signal: Academic correctness has measurable independent adverse evidence` |
| Operational signal: HR/payroll acceptance detects privacy, bias, money and recovery defects | D3 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0245-R01-AC-001` | `JEST-CASE backend/src/settings/settings-system.controller.spec.ts::BPA-COHORT-PROFILES D3 BP-BLUEPRINT-0245-R01-AC-001: Operational signal: HR/payroll acceptance detects privacy, bias, money and recovery defects` |
| Operational signal: Finance observability separates uncertain value from successful effects | D3 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0280-R01-AC-001` | `JEST-CASE backend/src/settings/settings-system.controller.spec.ts::BPA-COHORT-PROFILES D3 BP-BLUEPRINT-0280-R01-AC-001: Operational signal: Finance observability separates uncertain value from successful effects` |
| Operational signal: Approve separate bounded data inventories for analytics, crash, operations and replay | D3 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0455-R03-AC-001` | `JEST-CASE backend/src/settings/settings-system.controller.spec.ts::BPA-COHORT-PROFILES D3 BP-BLUEPRINT-0455-R03-AC-001: Operational signal: Approve separate bounded data inventories for analytics, crash, operations and replay` |
| Operational signal: Observe provider request, acceptance, outcome and reconciliation age separately | D3 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0463-AC-001` | `JEST-CASE backend/src/settings/settings-system.controller.spec.ts::BPA-COHORT-PROFILES D3 BP-BLUEPRINT-0463-AC-001: Operational signal: Observe provider request, acceptance, outcome and reconciliation age separately` |
| Operational signal: Measure workflow outcome and state age with private signals and rehearsed recovery | D3 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0492-AC-001` | `JEST-CASE backend/src/settings/settings-system.controller.spec.ts::BPA-COHORT-PROFILES D3 BP-BLUEPRINT-0492-AC-001: Operational signal: Measure workflow outcome and state age with private signals and rehearsed recovery` |
| Operational signal: Separate operational telemetry, product analytics, crash diagnostics and session replay authority | D3 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0433-FRESH028-AC-001` | `JEST-CASE backend/src/settings/settings-system.controller.spec.ts::BPA-COHORT-PROFILES D3 BP-BLUEPRINT-0433-FRESH028-AC-001: Operational signal: Separate operational telemetry, product analytics, crash diagnostics and session replay authority` |
| Release trust: wrong, unknown, revoked or expired keys, quorum, replay, rollback, rotation and compromise tests | D3 | `BP-RELEASE-TRUST-001` | `BP-RELEASE-AC-006` | `JEST-CASE backend/src/common/release-manifest-verifier.spec.ts::BPA-COHORT-PROFILES D3 BP-RELEASE-AC-006: Release trust: wrong, unknown, revoked or expired keys, quorum, replay, rollback, rotation and compromise tests` |
| Release trust: Promotion preserves reviewed ancestry and integration history | D3 | `BP-RELEASE-TRUST-001` | `BP-BLUEPRINT-0025-R01-AC-001` | `JEST-CASE backend/src/common/release-manifest-verifier.spec.ts::BPA-COHORT-PROFILES D3 BP-BLUEPRINT-0025-R01-AC-001: Release trust: Promotion preserves reviewed ancestry and integration history` |
| Release trust: Release profiles bind versioned policy and operating subprofiles | D3 | `BP-RELEASE-TRUST-001` | `BP-BLUEPRINT-0334-R02-AC-001` | `JEST-CASE backend/src/common/release-manifest-verifier.spec.ts::BPA-COHORT-PROFILES D3 BP-BLUEPRINT-0334-R02-AC-001: Release trust: Release profiles bind versioned policy and operating subprofiles` |
| Release trust: Define a finite non-recursive signed release bootstrap with key compromise and anti-rollback recovery | D3 | `BP-RELEASE-TRUST-001` | `BP-BLUEPRINT-0384-R02-AC-001` | `JEST-CASE backend/src/common/release-manifest-verifier.spec.ts::BPA-COHORT-PROFILES D3 BP-BLUEPRINT-0384-R02-AC-001: Release trust: Define a finite non-recursive signed release bootstrap with key compromise and anti-rollback recovery` |
| Reach claims: availability claims match evidenced profile cells | D4 | `BP-BLUEPRINT-0022-001` | `BP-BLUEPRINT-0022-AC-001` | `VITEST-CASE apps/portal/src/pages/settings/CountryPresetPage.test.tsx::BPA-COHORT-PROFILES D4 BP-BLUEPRINT-0022-AC-001: Reach claims: availability claims match evidenced profile cells` |
| Performance claims: budgets require device, percentile, sample window and conditions | D4 | `BP-BLUEPRINT-0023-001` | `BP-BLUEPRINT-0023-AC-001` | `JEST-CASE backend/src/settings/settings-system.controller.spec.ts::BPA-COHORT-PROFILES D4 BP-BLUEPRINT-0023-AC-001: Performance claims: budgets require device, percentile, sample window and conditions` |
| Locale and accessibility admission: RTL, glyphs, long names, scale and assistive technology across login and recovery | D4 | `BP-BLUEPRINT-0024-001` | `BP-BLUEPRINT-0024-AC-001` | `VITEST-CASE apps/portal/src/pages/settings/LocaleSettingsPage.test.tsx::BPA-COHORT-PROFILES D4 BP-BLUEPRINT-0024-AC-001: Locale and accessibility admission: RTL, glyphs, long names, scale and assistive technology across login and recovery` |
| Operational signal: correct unit and outcome, redaction, bounded labels, missing-signal detection, owner/runbook and retention | D4 | `BP-OPS-SIGNAL-001` | `BP-OPS-SIGNAL-AC-001` | `JEST-CASE backend/src/settings/settings-system.controller.spec.ts::BPA-COHORT-PROFILES D4 BP-OPS-SIGNAL-AC-001: Operational signal: correct unit and outcome, redaction, bounded labels, missing-signal detection, owner/runbook and retention` |
| Operational signal: Operators detect failing user outcomes and can restore usable service | D4 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0027-R02-AC-001` | `JEST-CASE backend/src/settings/settings-system.controller.spec.ts::BPA-COHORT-PROFILES D4 BP-BLUEPRINT-0027-R02-AC-001: Operational signal: Operators detect failing user outcomes and can restore usable service` |
| Operational signal: Tenancy faults yield actionable privacy-safe operations signals | D4 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0099-R01-AC-001` | `JEST-CASE backend/src/settings/settings-system.controller.spec.ts::BPA-COHORT-PROFILES D4 BP-BLUEPRINT-0099-R01-AC-001: Operational signal: Tenancy faults yield actionable privacy-safe operations signals` |
| Operational signal: Security telemetry minimizes identifiers and respects data-class retention | D4 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0157-R01-AC-001` | `JEST-CASE backend/src/settings/settings-system.controller.spec.ts::BPA-COHORT-PROFILES D4 BP-BLUEPRINT-0157-R01-AC-001: Operational signal: Security telemetry minimizes identifiers and respects data-class retention` |
| Operational signal: Security actions emit durable redacted outcomes with operational recovery | D4 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0159-R02-AC-001` | `JEST-CASE backend/src/settings/settings-system.controller.spec.ts::BPA-COHORT-PROFILES D4 BP-BLUEPRINT-0159-R02-AC-001: Operational signal: Security actions emit durable redacted outcomes with operational recovery` |
| Operational signal: Academic correctness has measurable independent adverse evidence | D4 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0189-R01-AC-001` | `JEST-CASE backend/src/settings/settings-system.controller.spec.ts::BPA-COHORT-PROFILES D4 BP-BLUEPRINT-0189-R01-AC-001: Operational signal: Academic correctness has measurable independent adverse evidence` |
| Operational signal: HR/payroll acceptance detects privacy, bias, money and recovery defects | D4 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0245-R01-AC-001` | `JEST-CASE backend/src/settings/settings-system.controller.spec.ts::BPA-COHORT-PROFILES D4 BP-BLUEPRINT-0245-R01-AC-001: Operational signal: HR/payroll acceptance detects privacy, bias, money and recovery defects` |
| Operational signal: Finance observability separates uncertain value from successful effects | D4 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0280-R01-AC-001` | `JEST-CASE backend/src/settings/settings-system.controller.spec.ts::BPA-COHORT-PROFILES D4 BP-BLUEPRINT-0280-R01-AC-001: Operational signal: Finance observability separates uncertain value from successful effects` |
| Operational signal: Approve separate bounded data inventories for analytics, crash, operations and replay | D4 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0455-R03-AC-001` | `VITEST-CASE apps/portal/src/pages/settings/PrivacySettingsPage.test.tsx::BPA-COHORT-PROFILES D4 BP-BLUEPRINT-0455-R03-AC-001: Operational signal: Approve separate bounded data inventories for analytics, crash, operations and replay` |
| Operational signal: Observe provider request, acceptance, outcome and reconciliation age separately | D4 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0463-AC-001` | `JEST-CASE backend/src/settings/settings-system.controller.spec.ts::BPA-COHORT-PROFILES D4 BP-BLUEPRINT-0463-AC-001: Operational signal: Observe provider request, acceptance, outcome and reconciliation age separately` |
| Operational signal: Measure workflow outcome and state age with private signals and rehearsed recovery | D4 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0492-AC-001` | `JEST-CASE backend/src/settings/settings-system.controller.spec.ts::BPA-COHORT-PROFILES D4 BP-BLUEPRINT-0492-AC-001: Operational signal: Measure workflow outcome and state age with private signals and rehearsed recovery` |
| Operational signal: Separate operational telemetry, product analytics, crash diagnostics and session replay authority | D4 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0433-FRESH028-AC-001` | `JEST-CASE backend/src/settings/settings-system.controller.spec.ts::BPA-COHORT-PROFILES D4 BP-BLUEPRINT-0433-FRESH028-AC-001: Operational signal: Separate operational telemetry, product analytics, crash diagnostics and session replay authority` |
| Release trust: wrong, unknown, revoked or expired keys, quorum, replay, rollback, rotation and compromise tests | D4 | `BP-RELEASE-TRUST-001` | `BP-RELEASE-AC-006` | `JEST-CASE backend/src/common/release-trust-admission.spec.ts::BPA-COHORT-PROFILES D4 BP-RELEASE-AC-006: Release trust: wrong, unknown, revoked or expired keys, quorum, replay, rollback, rotation and compromise tests` |
| Release trust: Promotion preserves reviewed ancestry and integration history | D4 | `BP-RELEASE-TRUST-001` | `BP-BLUEPRINT-0025-R01-AC-001` | `JEST-CASE backend/src/common/release-trust-admission.spec.ts::BPA-COHORT-PROFILES D4 BP-BLUEPRINT-0025-R01-AC-001: Release trust: Promotion preserves reviewed ancestry and integration history` |
| Release trust: Release profiles bind versioned policy and operating subprofiles | D4 | `BP-RELEASE-TRUST-001` | `BP-BLUEPRINT-0334-R02-AC-001` | `JEST-CASE backend/src/common/release-trust-admission.spec.ts::BPA-COHORT-PROFILES D4 BP-BLUEPRINT-0334-R02-AC-001: Release trust: Release profiles bind versioned policy and operating subprofiles` |
| Release trust: Define a finite non-recursive signed release bootstrap with key compromise and anti-rollback recovery | D4 | `BP-RELEASE-TRUST-001` | `BP-BLUEPRINT-0384-R02-AC-001` | `JEST-CASE backend/src/common/release-trust-admission.spec.ts::BPA-COHORT-PROFILES D4 BP-BLUEPRINT-0384-R02-AC-001: Release trust: Define a finite non-recursive signed release bootstrap with key compromise and anti-rollback recovery` |
| Reach claims: availability claims match evidenced profile cells | D5 | `BP-BLUEPRINT-0022-001` | `BP-BLUEPRINT-0022-AC-001` | `JEST-CASE backend/src/common/graph-cohort-profiles-acceptance.spec.ts::BPA-COHORT-PROFILES D5 BP-BLUEPRINT-0022-AC-001: Reach claims: availability claims match evidenced profile cells` |
| Performance claims: budgets require device, percentile, sample window and conditions | D5 | `BP-BLUEPRINT-0023-001` | `BP-BLUEPRINT-0023-AC-001` | `JEST-CASE backend/src/common/graph-cohort-profiles-acceptance.spec.ts::BPA-COHORT-PROFILES D5 BP-BLUEPRINT-0023-AC-001: Performance claims: budgets require device, percentile, sample window and conditions` |
| Locale and accessibility admission: RTL, glyphs, long names, scale and assistive technology across login and recovery | D5 | `BP-BLUEPRINT-0024-001` | `BP-BLUEPRINT-0024-AC-001` | `JEST-CASE backend/src/common/graph-cohort-profiles-acceptance.spec.ts::BPA-COHORT-PROFILES D5 BP-BLUEPRINT-0024-AC-001: Locale and accessibility admission: RTL, glyphs, long names, scale and assistive technology across login and recovery` |
| Operational signal: correct unit and outcome, redaction, bounded labels, missing-signal detection, owner/runbook and retention | D5 | `BP-OPS-SIGNAL-001` | `BP-OPS-SIGNAL-AC-001` | `JEST-CASE backend/src/common/graph-cohort-profiles-acceptance.spec.ts::BPA-COHORT-PROFILES D5 BP-OPS-SIGNAL-AC-001: Operational signal: correct unit and outcome, redaction, bounded labels, missing-signal detection, owner/runbook and retention` |
| Operational signal: Operators detect failing user outcomes and can restore usable service | D5 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0027-R02-AC-001` | `JEST-CASE backend/src/common/graph-cohort-profiles-acceptance.spec.ts::BPA-COHORT-PROFILES D5 BP-BLUEPRINT-0027-R02-AC-001: Operational signal: Operators detect failing user outcomes and can restore usable service` |
| Operational signal: Tenancy faults yield actionable privacy-safe operations signals | D5 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0099-R01-AC-001` | `JEST-CASE backend/src/common/graph-cohort-profiles-acceptance.spec.ts::BPA-COHORT-PROFILES D5 BP-BLUEPRINT-0099-R01-AC-001: Operational signal: Tenancy faults yield actionable privacy-safe operations signals` |
| Operational signal: Security telemetry minimizes identifiers and respects data-class retention | D5 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0157-R01-AC-001` | `JEST-CASE backend/src/common/graph-cohort-profiles-acceptance.spec.ts::BPA-COHORT-PROFILES D5 BP-BLUEPRINT-0157-R01-AC-001: Operational signal: Security telemetry minimizes identifiers and respects data-class retention` |
| Operational signal: Security actions emit durable redacted outcomes with operational recovery | D5 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0159-R02-AC-001` | `JEST-CASE backend/src/common/graph-cohort-profiles-acceptance.spec.ts::BPA-COHORT-PROFILES D5 BP-BLUEPRINT-0159-R02-AC-001: Operational signal: Security actions emit durable redacted outcomes with operational recovery` |
| Operational signal: Academic correctness has measurable independent adverse evidence | D5 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0189-R01-AC-001` | `JEST-CASE backend/src/common/graph-cohort-profiles-acceptance.spec.ts::BPA-COHORT-PROFILES D5 BP-BLUEPRINT-0189-R01-AC-001: Operational signal: Academic correctness has measurable independent adverse evidence` |
| Operational signal: HR/payroll acceptance detects privacy, bias, money and recovery defects | D5 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0245-R01-AC-001` | `JEST-CASE backend/src/common/graph-cohort-profiles-acceptance.spec.ts::BPA-COHORT-PROFILES D5 BP-BLUEPRINT-0245-R01-AC-001: Operational signal: HR/payroll acceptance detects privacy, bias, money and recovery defects` |
| Operational signal: Finance observability separates uncertain value from successful effects | D5 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0280-R01-AC-001` | `JEST-CASE backend/src/common/graph-cohort-profiles-acceptance.spec.ts::BPA-COHORT-PROFILES D5 BP-BLUEPRINT-0280-R01-AC-001: Operational signal: Finance observability separates uncertain value from successful effects` |
| Operational signal: Approve separate bounded data inventories for analytics, crash, operations and replay | D5 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0455-R03-AC-001` | `JEST-CASE backend/src/common/graph-cohort-profiles-acceptance.spec.ts::BPA-COHORT-PROFILES D5 BP-BLUEPRINT-0455-R03-AC-001: Operational signal: Approve separate bounded data inventories for analytics, crash, operations and replay` |
| Operational signal: Observe provider request, acceptance, outcome and reconciliation age separately | D5 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0463-AC-001` | `JEST-CASE backend/src/common/graph-cohort-profiles-acceptance.spec.ts::BPA-COHORT-PROFILES D5 BP-BLUEPRINT-0463-AC-001: Operational signal: Observe provider request, acceptance, outcome and reconciliation age separately` |
| Operational signal: Measure workflow outcome and state age with private signals and rehearsed recovery | D5 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0492-AC-001` | `JEST-CASE backend/src/common/graph-cohort-profiles-acceptance.spec.ts::BPA-COHORT-PROFILES D5 BP-BLUEPRINT-0492-AC-001: Operational signal: Measure workflow outcome and state age with private signals and rehearsed recovery` |
| Operational signal: Separate operational telemetry, product analytics, crash diagnostics and session replay authority | D5 | `BP-OPS-SIGNAL-001` | `BP-BLUEPRINT-0433-FRESH028-AC-001` | `JEST-CASE backend/src/common/graph-cohort-profiles-acceptance.spec.ts::BPA-COHORT-PROFILES D5 BP-BLUEPRINT-0433-FRESH028-AC-001: Operational signal: Separate operational telemetry, product analytics, crash diagnostics and session replay authority` |
| Release trust: wrong, unknown, revoked or expired keys, quorum, replay, rollback, rotation and compromise tests | D5 | `BP-RELEASE-TRUST-001` | `BP-RELEASE-AC-006` | `JEST-CASE backend/src/common/graph-cohort-profiles-acceptance.spec.ts::BPA-COHORT-PROFILES D5 BP-RELEASE-AC-006: Release trust: wrong, unknown, revoked or expired keys, quorum, replay, rollback, rotation and compromise tests` |
| Release trust: Promotion preserves reviewed ancestry and integration history | D5 | `BP-RELEASE-TRUST-001` | `BP-BLUEPRINT-0025-R01-AC-001` | `JEST-CASE backend/src/common/graph-cohort-profiles-acceptance.spec.ts::BPA-COHORT-PROFILES D5 BP-BLUEPRINT-0025-R01-AC-001: Release trust: Promotion preserves reviewed ancestry and integration history` |
| Release trust: Release profiles bind versioned policy and operating subprofiles | D5 | `BP-RELEASE-TRUST-001` | `BP-BLUEPRINT-0334-R02-AC-001` | `JEST-CASE backend/src/common/graph-cohort-profiles-acceptance.spec.ts::BPA-COHORT-PROFILES D5 BP-BLUEPRINT-0334-R02-AC-001: Release trust: Release profiles bind versioned policy and operating subprofiles` |
| Release trust: Define a finite non-recursive signed release bootstrap with key compromise and anti-rollback recovery | D5 | `BP-RELEASE-TRUST-001` | `BP-BLUEPRINT-0384-R02-AC-001` | `JEST-CASE backend/src/common/graph-cohort-profiles-acceptance.spec.ts::BPA-COHORT-PROFILES D5 BP-BLUEPRINT-0384-R02-AC-001: Release trust: Define a finite non-recursive signed release bootstrap with key compromise and anti-rollback recovery` |

---

## Agent implementation request

Copy when asking the implementing agent to build this feature (`@` this file):

```text
Implement Feature 08 from @features/feature-08-cohort-profiles.md on branch `feature/08-cohort-profiles` for graph feature BPA-COHORT-PROFILES.

Follow the graph task order: D2 (non-activating policy-input and target-contract boundary in backend/src/common/graph-cohort-profiles-policy-helper.ts) -> D3 (backend primitives under backend/src/settings plus the pure manifest verifier under backend/src/common, migrations, DTOs, regenerate backend/openapi.json and the client projections through the pinned scripts) -> D4 (joined journey: the declared portal settings pages plus platform-admin read-only views, and the bootstrap and manifest-admission proof in backend/src/common/release-trust-admission.spec.ts) -> D5 (acceptance in backend/src/common/graph-cohort-profiles-acceptance.spec.ts).
Create every test named in the Test Coverage Map with the exact fullName `<FID> <Dn> <AC id>: <scenario title>` (describe `<FID> <Dn>`, it `<AC id>: <scenario title>`). Run the canonical backend verification (docker-verify) and the portal Vitest suite before finishing.
No availability, legal, performance or locale claim without an evidenced profile cell; no budget without device, percentile, sample/window and conditions; signals carry only approved, bounded, redacted fields; manifests verify against a pinned registry and fail closed.
Do not generate keys, set provider credentials, sign receipts, enable any operation or invent thresholds; those are owner and release-authority actions (TRUST-R1/R2, LB-10, LB-26, OWNER-UX-001).
Do not implement behaviour not in this spec. Update living references and the graph completion record in the same change.
```

**Reference updates for this feature:** `docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md` (only through its reviewed edit), `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md` (only through the governed rebind), `docs/architecture/specs/SECURITY_SPEC.md` (telemetry inventories if they change).

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPA-COHORT-PROFILES.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPA-COHORT-PROFILES`: `backend/src/common/release-manifest-verifier.ts`, `backend/src/settings/cohort-profiles.controller.ts`, `backend/src/settings/cohort-profiles.helper.ts`, `backend/src/settings/dto/cohort-profiles.dto.ts`
- `PRODUCT-D4-BPA-COHORT-PROFILES`: `backend/src/common/release-trust-admission.helper.ts`

---

## Definition of Done

- [ ] every anchor in the Test Coverage Map implemented and passing in its canonical check (D1 trace; D2-D5 Jest/Vitest)
- [ ] migrations applied and reversible; `backend/openapi.json` and generated projections regenerated and freshness checks green
- [ ] isolation / authorization negative tests pass: tenant token on `/control/**`, tenant admin widening a cohort, role-rank-only actor, second tenant reading another tenant's signals
- [ ] mutation proof: add an unsupported claim, drop the percentile requirement, let an unapproved field through, accept an unknown key, accept an older sequence, skip ancestry; each makes its anchor fail and is restored
- [ ] seeded-canary test passes in the production artifact before any error-report provider is enabled; missing-signal alerts fire in fault injection
- [ ] UX states (evidenced/unavailable, loading, empty, error, denied, unknown-not-healthy, online-only) and WCAG 2.2 AA verified on the declared settings pages
- [ ] docs and living references updated; graph product completion recorded; release-profile status updated; TRUST-R1/R2 and PROFILE-R1/R2 receipts referenced by digest, not asserted

---

## Out of Scope

- Key generation, token purchase, KMS setup and signing ceremonies (owner and LANE-RELEASE actions under LB-10 D10-2).
- The ADR-007 runtime envelope, operation catalogue (LB-09) and discovery projection implementation (graph features BPA-SURFACE-CONTRACTS, BPA-PRINCIPAL-CAPABILITIES and the release-authority lane).
- Tenant provisioning, restriction and entitlement activation (graph feature BPA-TENANCY-LIFECYCLE).
- Product analytics, crash diagnostics and session replay as enabled capabilities (kept off; BP-PRODUCT-ANALYTICS-001, BP-CRASH-DIAGNOSTICS-001, BP-SESSION-REPLAY-001).
- Provider-specific observability for payments, messaging and files (graph features BPB-PROVIDER-* and BPB-SECURITY-*).
- Counsel-authored privacy and terms text, the legal and data-class matrix and incident procedures (LB-08).
- Native (Flutter) performance, device and accessibility evidence, and PWA/offline claims (no native or PWA profile exists).
- Country, curriculum, language or provider availability claims of any kind.

---

## Release Status

| Requirement | Register profile | FIRST_SCHOOL_PORTAL_V1 status |
|---|---|---|
| `BP-BLUEPRINT-0022-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in FIRST_SCHOOL_PORTAL_V1 (full-scope proposal row, disabled; no reachable success path) |
| `BP-BLUEPRINT-0023-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in FIRST_SCHOOL_PORTAL_V1 (full-scope proposal row, disabled; no reachable success path) |
| `BP-BLUEPRINT-0024-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in FIRST_SCHOOL_PORTAL_V1 (full-scope proposal row, disabled; no reachable success path) |
| `BP-OPS-SIGNAL-001` | PILOT_TEMPLATE_UNAPPROVED | List A: proposed ENABLED in FIRST_SCHOOL_PORTAL_V1 (draft, unapproved). List A row 46; telemetry stance fixed by LB-26 (Vercel logs + scrubbed backend error reports only) |
| `BP-RELEASE-TRUST-001` | PILOT_TEMPLATE_UNAPPROVED | Not listed in FIRST_SCHOOL_PORTAL_V1 (full-scope proposal row, disabled; no reachable success path). Referenced control prerequisite; blocked on ADR-007 acceptance (TRUST-R2) and the LB-10 receipts (TRUST-R1) |

FIRST_SCHOOL_PORTAL_V1 (draft, unapproved) lists `BP-OPS-SIGNAL-001` as list A row 46 (proposed ENABLED); `BP-RELEASE-TRUST-001` is a referenced control prerequisite (the `BP-RELEASE-*` controls) and the three `BP-BLUEPRINT-002x` rows are full-scope control prerequisites, never enabled. Rows waiting on owner decisions: TRUST-R1 (2026-10-30) and TRUST-R2 (2026-11-16) for ADR-007 and the LB-10 key, quorum and cohort decisions; PROFILE-R1 (2026-11-06) and PROFILE-R2 (2026-11-20); the entry-level Android phone (2026-11-06); the telemetry canary (LB-26) and the alerting capability test (OPS-ALERTING-001, 2026-11-16); counsel's public text (LB-08-PUBLIC-TEXT). Post-launch: additional locales (each with human review), PWA/native profiles with their own device evidence, analytics/crash/replay inventories if ever approved, and GA-level claims.

**Activation blockers from the register (generated).** 5 of the 5 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? The three parts below answer it; where the honest answer is "not in this release profile", that is stated rather than implied.

### 1. Specification integrity

What objective evidence shows this file is the correct, current, complete-enough expression of the approved outcome:

| Claim | Objective evidence |
|---|---|
| Requirement and AC text | 5 requirements and 19 acceptance-criterion rows copied from `PRODUCT_SPEC.md` by id (FR list, Gherkin and Test Coverage Map cite every id); their `APPROVED_REQUIREMENT` label is a preparer's label, not approval (independent review of the Blueprint reconciliation is still null, `INV-VERIFY-056`). |
| Blueprint basis | 20 NORMATIVE spans in 17 ACCEPTED candidates of `BLUEPRINT_RECONCILIATION.json`, listed with line ranges in Blueprint Reconciliation; contradictions are resolved or OPEN with a decision id. |
| Owner position | LB-05 (row set), LB-10 D10-1..D10-9 and ADR-007-A1..A7 (trust), LB-26 (telemetry), OWNER-UX-001-Q1 (device, networks, language, no service worker), OPS-ALERTING-001, LB-08-PUBLIC-TEXT; all decided by the delegated session and ratified only by TRUST-R1/R2 and PROFILE-R1/R2 (not yet signed). |
| Observed code reality | `backend/src/settings` (system, data-privacy, integrations, audit-log read, localization DTO) and the twenty settings pages were read in the live repo; there is no versioned profile object or manifest verifier (only the temporary fail-closed `ReleaseAdmissionGuard`); the public privacy/terms bodies carry compliance claims (LB-08-PUBLIC-TEXT). |
| Constraints | ADR-004, ADR-005, ADR-006, ADR-007 (Proposed), INV-TRUTH-028, INV-AUTHZ-028, INV-SEC-005, INV-VERIFY-050/056, CLAUDE.md rules 7 and 8. |

What would prove this specification wrong (falsifiers - any one returns the work to the earliest affected phase before code or tests are made green against it):

- ADR-007 acceptance review (TRUST-R2) finds the manifest binding, quorum model or bootstrap unsound, changing the verification criteria.
- Counsel in the school's jurisdiction requires in-country hosting or registration that makes the chosen providers and regions unlawful, changing the provider and region cells.
- The school or counsel rejects the telemetry stance (for example opaque ids in logs) or requires a different retention.
- Measurement on the named phone shows the portal unusable on the constrained profile without a service worker, reopening OWNER-UX-001-Q1.
- The independent Blueprint review re-classifies a candidate in this family or finds the reach/performance/locale controls belong to separate features.
- Graph maintainers move the signal emitters or the manifest verifier into this feature's footprint, which would change anchor files, not requirements.

### 2. Implementation conformance

Requirement -> acceptance criterion -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control, per reconciled candidate (the per-AC chain with executable anchors is the Test Coverage Map):

| Candidate | Requirements (acceptance criteria) | Decision | Implementation boundary and independent evidence | Production signal (detect) | Recovery control (reverse) |
|---|---|---|---|---|---|
| `BP-CAND-0022` | `BP-BLUEPRINT-0022-001` (1 AC) | `DECISION-50d246a14576e28be463` | `PRODUCT-D3-BPA-COHORT-PROFILES`; D5 `backend/src/common/graph-cohort-profiles-acceptance.spec.ts` | unsupported geography claim or omitted scope cell. | Correct claim and restore missing reconciliation work. |
| `BP-CAND-0023` | `BP-BLUEPRINT-0023-001` (1 AC) | `DECISION-f99b000ff64088d4b9cc` | `PRODUCT-D3-BPA-COHORT-PROFILES`; D5 `backend/src/common/graph-cohort-profiles-acceptance.spec.ts` | profile-budget exceedance. | Stop affected rollout and retain measured compatible artifact. |
| `BP-CAND-0024` | `BP-BLUEPRINT-0024-001` (1 AC) | `DECISION-f99b000ff64088d4b9cc` | `PRODUCT-D3-BPA-COHORT-PROFILES`; D5 `backend/src/common/graph-cohort-profiles-acceptance.spec.ts` | locale/accessibility failures. | Disable unsupported locale claims and provide approved accessible fallback. |
| `BP-CAND-0027` | `BP-OPS-SIGNAL-001` (12 AC) | `DECISION-ba4a074191d24d9ad6b4` | `PRODUCT-D3-BPA-NATIVE-SESSION-CUSTODY`, `PRODUCT-D3-BPA-COHORT-PROFILES`; D5 `backend/src/common/graph-cohort-profiles-acceptance.spec.ts` | outcome failure/queue age/dependency health. | Named runbook contains and restores. |
| `BP-CAND-0099` | `BP-OPS-SIGNAL-001` (12 AC) | `DECISION-ba4a074191d24d9ad6b4` | `PRODUCT-D3-BPA-COHORT-PROFILES`; D5 `backend/src/common/graph-cohort-profiles-acceptance.spec.ts` | denial/provisioning/quota/reconciliation age. | Scoped runbooks reconcile original operation. |
| `BP-CAND-0157` | `BP-OPS-SIGNAL-001` (12 AC) | `DECISION-357637929ca5e12bd761`, `DECISION-ba4a074191d24d9ad6b4` | `PRODUCT-D3-BPA-NATIVE-SESSION-CUSTODY`, `PRODUCT-D3-BPA-COHORT-PROFILES`; D5 `backend/src/common/graph-cohort-profiles-acceptance.spec.ts` | telemetry canary/retention overrun. | Stop unsafe emission and minimize retained data under authority. |
| `BP-CAND-0159` | `BP-OPS-SIGNAL-001` (12 AC) | `DECISION-357637929ca5e12bd761`, `DECISION-ba4a074191d24d9ad6b4` | `PRODUCT-D3-BPA-COHORT-PROFILES`, `PRODUCT-D3-BPA-DURABLE-PROCESS`; D5 `backend/src/common/graph-cohort-profiles-acceptance.spec.ts` | missing security outcome/replay surge. | Contain affected ceremony and reconcile durable state. |
| `BP-CAND-0189` | `BP-OPS-SIGNAL-001` (12 AC) | `DECISION-2c9919a724fa896b925a`, `DECISION-1c24a06ac5bad3436bc0` | `PRODUCT-D3-BPA-COHORT-PROFILES`; D5 `backend/src/common/graph-cohort-profiles-acceptance.spec.ts` | conflict/correction/publication mismatch and queue age. | Halt issuance and execute reasoned correction/reissue. |
| `BP-CAND-0245` | `BP-OPS-SIGNAL-001` (12 AC) | `DECISION-d6e3eae6dbd403fb0478`, `DECISION-1c24a06ac5bad3436bc0` | `PRODUCT-D3-BPA-COHORT-PROFILES`; D5 `backend/src/common/graph-cohort-profiles-acceptance.spec.ts` | payroll imbalance/reconciliation age/provider failure. | Stop new payroll effects and reconcile scoped items. |
| `BP-CAND-0280` | `BP-OPS-SIGNAL-001` (12 AC) | `DECISION-e1e1062b56fff1b03a1d` | `PRODUCT-D3-BPA-NATIVE-SESSION-CUSTODY`, `PRODUCT-D3-BPA-COHORT-PROFILES`; D5 `backend/src/common/graph-cohort-profiles-acceptance.spec.ts` | Route each alert to its owned reconciliation/runbook action. | Disable initiation if recovery cannot contain the fault. |
| `BP-CAND-0433` | `BP-OPS-SIGNAL-001` (12 AC) | `DECISION-dd0868a418cb64b237e3`, `DECISION-bf9e7dddc73cb9b83e46`, `DECISION-ad340e1fc227b38fd4ee` | `PRODUCT-D3-BPA-COHORT-PROFILES`, `PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS`, `PRODUCT-D3-BPB-SECURITY-PRIVACY-TELEMETRY`; D5 `backend/src/common/graph-cohort-profiles-acceptance.spec.ts` | privacy_capture_denied, rights_request_age and copy_reconciliation_incomplete by safe data class | Stop affected collection/dispatch, revoke future access, reconcile each copy and publish a minimal completed or lawful-denial rights receipt. |
| `BP-CAND-0455` | `BP-OPS-SIGNAL-001` (12 AC) | `DECISION-dd0868a418cb64b237e3`, `DECISION-af6e73f855afc55d786c`, `DECISION-bf9e7dddc73cb9b83e46`, `DECISION-ad340e1fc227b38fd4ee` | `PRODUCT-D3-BPA-COHORT-PROFILES`, `PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS`, `PRODUCT-D3-BPB-SECURITY-PRIVACY-TELEMETRY`; D5 `backend/src/common/graph-cohort-profiles-acceptance.spec.ts` | event_schema_denied, exchange_schema_stale and external_disclosure_denied | Stop the exact collection/export operation; correct the authoritative mapping/schema and preserve already-disclosed-copy incident tracking. |
| `BP-CAND-0463` | `BP-OPS-SIGNAL-001` (12 AC) | `DECISION-af6e73f855afc55d786c`, `DECISION-49a1faa1712a8ded7b32`, `DECISION-bf9e7dddc73cb9b83e46`, `DECISION-ad340e1fc227b38fd4ee` | `PRODUCT-D3-BPA-COHORT-PROFILES`; D5 `backend/src/common/graph-cohort-profiles-acceptance.spec.ts` | webhook_destination_denied, delivery_backlog_age and provider_outcome_unknown | Disable destination delivery, retain outbox/event identity and reconcile status; reverify the destination and key before any new allowed attempt. |
| `BP-CAND-0492` | `BP-OPS-SIGNAL-001` (12 AC) | `DECISION-af7100e269ef9d6e6233`, `DECISION-49a1faa1712a8ded7b32`, `DECISION-783cbd9bc68025ecb690`, `DECISION-bf9e7dddc73cb9b83e46`, `DECISION-ad340e1fc227b38fd4ee` | `PRODUCT-D3-BPA-COHORT-PROFILES`; D5 `backend/src/common/graph-cohort-profiles-acceptance.spec.ts` | control_operation_denied, correction_lag and missing_recovery_evidence | Return to the earliest stale authority requirement, contain affected operations and revalidate exact-source evidence before resume. |
| `BP-CAND-0025` | `BP-RELEASE-TRUST-001` (4 AC) | `DECISION-28844b6b7377af3dd62c` | `PRODUCT-D3-BPA-COHORT-PROFILES`; D5 `backend/src/common/graph-cohort-profiles-acceptance.spec.ts` | branch/provenance receipt mismatch. | Hold promotion and reconcile through reviewed merge PR. |
| `BP-CAND-0334` | `BP-RELEASE-TRUST-001` (4 AC) | `DECISION-9976dec0bad1f0d3f88a` | `PRODUCT-D3-BPA-TYPED-OFFLINE`, `PRODUCT-D3-BPA-COHORT-PROFILES`; D5 `backend/src/common/graph-cohort-profiles-acceptance.spec.ts` | Observe incomplete/invalid profile rejection. | Retain the target proposal and restore the last valid admitted activation safely. |
| `BP-CAND-0384` | `BP-RELEASE-TRUST-001` (4 AC) | `DECISION-e96ab5d3140b62fa7424`, `DECISION-af7100e269ef9d6e6233`, `DECISION-bf9e7dddc73cb9b83e46`, `DECISION-ad340e1fc227b38fd4ee` | `PRODUCT-D3-BPA-TYPED-OFFLINE`, `PRODUCT-D3-BPA-COHORT-PROFILES`; D5 `backend/src/common/graph-cohort-profiles-acceptance.spec.ts` | operation_admission_denied and credential_mode_rejected counts with operation ID and safe reason only | Disable the affected operation; retain attempted artifact/profile identity; repair trust/configuration and replay current admission before restoring traffic. |

**Detect, contain, reverse.** Detect: the production signals above plus the feature's observability alerts. Contain: the release profile and manifest state machine (SUSPENDED/REVOKED, cohort removal by emergency-disable), the release guard that answers 503 on product routes until activation, removal of a provider environment key (kill switch per provider) and the predecessor manifest staying in force when verification fails. Reverse: the recovery controls above; every mutation is reversible by a reasoned forward version or by the profile gate, never by deleting history.

### 3. Completion path

| State | What makes it true for this feature |
|---|---|
| IMPLEMENTED | D2-D5 code merged on `feature/08-cohort-profiles` with every anchor of the Test Coverage Map present (verification may still be open). |
| VERIFIED | Every anchor passes in its canonical check on the exact tree: canonical backend verification receipt current (`check`), portal/Dart suites where an anchor exists, OpenAPI and generated-client freshness, isolation and authorization negative tests, mutation proofs recorded. |
| CODE-CONVERGED | The frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H are valid for the whole contract (graph-level state; this file cannot declare it). |
| RELEASE-READY | The exact artifact digest, operation-catalogue digest, migration, configuration, signed boot policy and key registry, TRUST-R1/R2 and PROFILE-R1/R2 receipts, measured device evidence (LB-24), seeded-canary result, alerting capability test, restore rehearsal with application recovery, and runbooks are ready and bound by digest; none is asserted without its receipt. |
| PRODUCTION-COMPLETE | The artifact is deployed, the STAGED first-school cohort manifest is live (T0+15 on 2026-12-12), critical journeys emit healthy signals with owned alerts through the 28-day observation window after S3 (zero missing-signal gaps, zero unauthorized transitions, claims check clean), and follow-ups are owned. |
| FIXED-NOT-LIVE | Repository work verified but a declared owner action remains: signing TRUST-R1/R2 and PROFILE-R1/R2, hardware tokens and KMS setup, the entry-level phone, alerting accounts and payments, counsel's public text, or the production deployment. Never reported as deployed or closed. |

**Critical journeys and SLO signals.** Critical journeys: claims projection and check; budget recording; locale admission; signal inventory approval and emission; manifest admission and transition; cohort change; emergency suspend. Signals: unsupported-claim count (must be zero), budgets without methodology (must be zero), unapproved-field and cardinality drops, missing-signal alerts, manifest verification failures by reason, transitions without receipts (must be zero), alert-delivery heartbeat.

**Owned follow-ups (nothing here may stay FIXED-NOT-LIVE without a named owner action):**

- Owner: sign TRUST-R1 (by 2026-10-30), add the backup-contact addendum (2026-11-06), sign TRUST-R2 (by 2026-11-16), PROFILE-R1 (2026-11-06 latest) and PROFILE-R2 (2026-11-20).
- Owner: order the hardware tokens (2026-10-14), run the acceptance test and key ceremony, create the AWS KMS keys and OIDC roles (D10-2).
- Owner: buy the entry-level Android phone (2026-11-06) and run the alerting capability test (2026-11-16); upgrade the paid tier on 2026-11-23.
- Owner and counsel: name the school's country, rewrite the public privacy and terms text and set telemetry retention (LB-04-FACTS, LB-08).
- Engineering: remove browser telemetry initializers and the web-vitals beacon; land the release guard; pass the seeded-canary test before setting SENTRY_DSN.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).

---
