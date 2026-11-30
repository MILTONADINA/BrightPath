# BrightPath Masterpiece Engineering Workflow

> **Status:** Canonical operational workflow for AI-assisted, spec-driven
> engineering. The normative product and verification rules remain in
> [`PLATFORM_INVARIANTS_SPEC.md`](specs/PLATFORM_INVARIANTS_SPEC.md). This file
> explains how those rules are taken from an idea through production without
> allowing an agent, tool, or green check to certify itself.
> The machine-readable projection is
> [`lifecycle-contract.json`](../../scripts/masterpiece/lifecycle-contract.json).

## Permanent control questions

At governed lifecycle decisions, every Codex, Claude Code, Cursor, CI, or human
workflow MUST retain evidence answering both questions, with specification
integrity established before implementation conformance. Use the relevant
phase evidence; individual reads, local edits and unchanged checks do not need
a repeated question-and-answer ritual:

> What objective evidence shows that the proposed specification is the
> correct, current, complete-enough expression of the approved user and
> operational outcome—and what evidence would prove that specification wrong?

> What objective evidence proves this change satisfies the approved
> specification in the real target environment—and how will we detect,
> contain, and reverse it if it is wrong?

Approval is necessary, but it is not evidence that a specification is accurate.
The first answer must challenge stale assumptions, internal contradictions,
unexamined failure modes, implementation-shaped requirements, and conflicts
with observed user or production reality. The second answer is incomplete
unless it identifies the requirement, acceptance criterion, decision,
implementation boundary, independent evidence, production signal, and recovery
control. A perfectly implemented incorrect specification is a failed outcome.

## Authority and sources of truth

When sources disagree, use this order and stop on a material unresolved
conflict:

1. An explicit, current engineer decision within the engineer's authority.
2. Applicable law, contract, privacy, safety, and production-owner controls.
3. `PLATFORM_INVARIANTS_SPEC.md` and the approved product/API/security/UX specs.
4. Accepted ADRs, schemas, migrations, interface contracts, and acceptance
   criteria.
5. The current living plan and risk/decision/exception records.
6. The implementation and its documentation.

Code is evidence of current behaviour; it is not proof that the behaviour is
intended. A test is evidence only when it exercises the authoritative boundary,
is able to fail, and is bound to the exact source and environment being claimed.
Historical findings inform detection after a candidate is found; they never
suppress or excuse a recurrence.

Likewise, a specification is a versioned, falsifiable control hypothesis—not
scripture. An `APPROVED` label does not make it internally consistent, current,
safe, feasible, or aligned with the intended user outcome. Before it drives
implementation, its material claims must be reconciled against explicit owner
decisions, observed workflows, applicable constraints, architecture and data
boundaries, adverse cases, and authoritative external behaviour. New evidence
that invalidates a clause returns the work to the earliest affected phase and
repairs the clause before tests or code are made green against it.

### Blueprint reconciliation contract

[`BLUEPRINT.md`](../../BLUEPRINT.md) is a required product/domain design input,
not a monolithic authority that can silently override newer evidence. It mixes
valuable user, workflow, data, African-context, and operational intent with
implementation choices recorded in March 2026. Every blueprint requirement
used for new work MUST therefore receive an explicit disposition in
[`BLUEPRINT_RECONCILIATION.md`](BLUEPRINT_RECONCILIATION.md):

- `ACCEPTED` — assign a stable requirement and acceptance-criterion ID, then
  complete the full requirement-to-recovery traceability chain;
- `IMPLEMENTED` — retain the same chain and prove the current implementation
  independently rather than trusting a blueprint or code claim;
- `SUPERSEDED` — cite the newer approved requirement or accepted ADR and keep
  the original statement as historical decision evidence;
- `CONFLICT` — stop at the earliest affected lifecycle phase until the
  responsible engineer resolves the material product or architecture choice;
- `OUT_OF_SCOPE` or `N/A` — record a specific reason and approver; or
- `CANDIDATE` — remain visibly open and ineligible for a production-complete
  claim.

Examples and technology sketches in the blueprint are not tests. Tests derive
from the approved acceptance criteria and must prove observable behaviour at
the relevant boundary. No blueprint segment may disappear because it was
inconvenient, stale, duplicated, or larger than one model context window.
Before a complete reconciliation can be CODE-CONVERGED, a dedicated
bounded fresh-process review matrix—not the general code sweep—must receive the
exact source spans, candidates, and trace evidence, then pass a separate
cross-unit synthesis review. The control plane derives approval only from an
exhaustive calibrated matrix with no objections or limitations. The exact
matrix and replay contract is normative under `INV-VERIFY-056`.

## The twelve always-on questions

At each phase boundary the acting agent records answers to these questions. A
verified fact cites its source; an assumption is labelled; a material unknown
blocks progression.

1. What exact user or business outcome am I advancing?
2. What is the authoritative source of truth, and what proves that it still
   represents the intended outcome?
3. What do I know from evidence, what am I assuming, and what evidence would
   falsify the current specification?
4. Is anything ambiguous, contradictory, stale, incomplete, unverified, or
   shaped around the current implementation rather than the user outcome?
5. What invariants, contracts, data, security boundaries, and existing
   behaviours must remain intact?
6. What can fail, including partial failure, timeout, retry, duplication,
   concurrency, overload, malicious input, migration, and recovery?
7. Is this a reversible implementation choice, or a material decision the
   engineer must approve?
8. What is the smallest safe, reviewable, reversible vertical step?
9. What independent executable check will prove the intended behaviour and
   fail when it is broken?
10. How will production detect the failure, and how will operators contain and
    recover from it?
11. Does new evidence require a change to the specification, acceptance
    criteria, decision, plan, tests, detector, documentation, or runbook?
12. Am I production-complete, or have I merely finished writing code?

## Phase-gated lifecycle

Every phase is evaluated. `N/A` is permitted only with a recorded reason and
approver; silence is not `N/A`. A failed or indeterminate exit gate returns to
the earliest affected phase.

| Phase | Required questions and work | Exit evidence |
| --- | --- | --- |
| 1. Ground truth | Verify repository, branch, directory, instructions, dirty state, tools, target environments, build/test/package/migrate/deploy paths, current behaviour, and authority. Separate facts, assumptions, unknowns, risks, and pre-existing work. | Content-addressed baseline; verified commands and versions; current-state record; explicit unknowns and decision boundaries. |
| 2. Product outcome | Identify actors, problem, workflow, value, scope, non-goals, prohibited outcomes, and measurable success. Challenge the proposed outcome against observed workflows, contradictory sources, adverse cases, and current operational constraints rather than copying an inherited document. | Version-controlled product specification and glossary approved by the responsible engineer, with material assumptions and conflicts resolved and independent semantic review retained. |
| 3. Executable requirements | Give each functional, non-functional, security, privacy, accessibility, compatibility, reliability, performance, scale, and cost requirement a stable ID. Specify normal, empty, invalid, unauthorized, interrupted, degraded, concurrent, and recovery behaviour where applicable. | Observable acceptance criteria, boundary examples, measurable thresholds, and justified `N/A` decisions. |
| 4. Architecture | Choose the simplest sufficient design. Identify component, process, tenant, data, and trust boundaries; transactions, idempotency, compensation, locking, queues, migrations, coexistence, and rollback. Resolve high-risk uncertainty with a prototype or measurement. | ADRs; interface/data contracts; threat and failure models; compatibility and migration strategy; benchmark/prototype evidence when needed. |
| 5. Delivery plan | Divide work into small vertical increments with dependencies, safe parallelism, requirement IDs, affected boundaries, tests, risks, recovery, and definition of done. | Living, reviewable plan in which every milestone ends in working, independently verifiable behaviour. |
| 6. Implementation | Make the smallest coherent diff, follow local patterns, avoid speculative abstractions, and handle errors, cancellation, cleanup, retries, concurrency, authorization, migrations, and backward compatibility. | Reviewable change with traceability links, tests, documentation, and focused checks updated together. |
| 7. Verification | Independently exercise each acceptance criterion across applicable positive, negative, boundary, authorization, concurrency, failure, retry, recovery, migration, compatibility, and production-build paths. Review the complete diff. | Exact-tree CI and local evidence; mutation proof; no hidden skips, masks, weakened assertions, placeholders, or unexplained warnings. |
| 8. Security and supply chain | Protect assets and sensitive data across authentication, authorization, tenant isolation, validation, secrets, logging, dependencies, abuse cases, build inputs, and provenance. | Threat-model coverage; security and dependency scans; inventory/SBOM as required; traceable artifact; independent review of sensitive code. |
| 9. Release preparation | Promote the exact tested artifact. Prepare configuration, infrastructure, secrets, migrations, backups, flags, rollout stages, abort thresholds, rollback, and forward recovery. | Staging rehearsal; migration and restore proof; immutable artifact identity; release and recovery runbooks. |
| 10. Production readiness | Define critical journey signals, SLOs, capacity, dashboards, alerts, health checks, redaction, ownership, RTO, and RPO. | Production-readiness review; actionable alerts; named owners; synthetic checks; tested operational procedures. |
| 11. Deployment and aftercare | Use staged or canary rollout, run post-deploy journeys, observe errors/latency/traffic/saturation and business outcomes through the risk window, then remove temporary flags and compatibility paths. | Go/no-go record; production observations bound to the deployed artifact; rollback/containment readiness; retrospective and owned follow-ups. |

## Durable repository knowledge

The repository MUST durably represent these concerns at a level proportionate
to the system. A small project may combine them in one living specification;
BrightPath keeps their established specialized files.

- agent instructions and authority boundaries;
- product specification, glossary, scope, and non-goals;
- functional/non-functional requirements and acceptance criteria;
- architecture decisions, interface/data contracts, and failure models;
- living execution plan and definition of done;
- threat model, security, privacy, accessibility, and compliance requirements;
- verified development, build, test, package, migration, and generation commands;
- CI/CD, provenance, dependency, and artifact controls;
- deployment, migration, rollback, restore, and forward-recovery procedures;
- observability specification, SLOs, alerts, and operational runbooks;
- decision, risk, exception, `N/A`, and owner-action records.

Document volume is not the goal. Each artifact must be current,
clause-addressable where normative, connected to evidence, and retired or
superseded explicitly when it stops being authoritative.

### BrightPath evidence map

| Concern | Canonical repository location |
| --- | --- |
| Product outcome and scope | `docs/product/PRODUCT_SPEC.md` and approved feature specs |
| Living delivery plan, dependencies and forecast | `docs/product/DELIVERY_PLAN.md` |
| Blueprint requirement refinement | `BLUEPRINT.md` through `docs/architecture/BLUEPRINT_RECONCILIATION.md` |
| Normative cross-platform rules | `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` |
| API, security, and UX requirements | `docs/architecture/specs/API_DESIGN_SPEC.md`, `SECURITY_SPEC.md`, and `UX_SPEC.md` |
| Architecture and decisions | `docs/architecture/`, `docs/architecture/ADR/`, and scoped decision logs |
| Production backend host | `docs/architecture/ADR/ADR-002-BACKEND-HOSTING-VERCEL.md` |
| Phase readiness | `docs/architecture/PREFLIGHT_CHECKLIST.md` |
| Canonical verification | `docs/audit/VERIFICATION.md` and `scripts/ci-local-gates.sh` |
| Threat model | `docs/security/THREAT_MODEL.md` |
| Release and migration | `docs/ops/RELEASE_PROCESS.md` plus the applicable migration plan |
| Recovery and operations | `docs/deployment/DISASTER_RECOVERY.md`, `docs/ops/RUNBOOKS/`, and `docs/MONITORING_OBSERVABILITY_SETUP.md` |
| Audit convergence | `scripts/masterpiece/lifecycle-contract.json`, the current external receipts, and `scripts/masterpiece/state.json` |

## End-to-end traceability

Every important requirement preserves this complete chain. The chain begins
before the requirement so implementation cannot self-certify an inaccurate
specification:

```text
approved user/operational outcome and supporting evidence
→ reviewed, falsifiable requirement
→ acceptance criterion
→ architecture decision
→ implementation task and changed boundary
→ independent automated test or review evidence
→ production signal and threshold
→ rollback, containment, or forward-recovery control
```

A broken link is an open requirement. A prose claim, an approval label without
semantic review, an agent's confidence, a test written from the same mistaken
assumption as the spec or code, or an unbound prior run cannot fill a link.

## Decision boundary

An agent may make and transparently record a choice when it is low-risk,
internal, conventional for this repository, readily reversible, and consistent
with approved requirements.

The agent MUST stop and obtain the responsible engineer's decision before a
choice materially changes product behaviour or scope, architecture or public
contracts, user data or retention, privacy, authentication or authorization,
regulatory or contractual obligations, significant cost or schedule,
destructive migration, backward compatibility, production access, or an
irreversible external action. When authority is unavailable, record the work as
owner-gated rather than inventing approval or silently narrowing the goal.

## The self-improving loop

The primary work scheduler is the dependency graph described in
[`ENGINEERING_GRAPH.md`](ENGINEERING_GRAPH.md). The cycle below repairs a
selected node and its affected class; repeating the cycle alone is not a
delivery plan. Graph selection must preserve phase gates, semantic approval,
source-bound evidence, authority, retained failed attempts and downstream
invalidation. The bounded local executor does not replace canonical product,
Blueprint-review or sweep qualification. Missing integration remains explicit.

"Self-improving" means durable repository learning, not an unsupported claim
that a model changed its weights or will remember another session.

```text
DETECT → CLASSIFY → SPECIFY → FIX → VERIFY → RECORD
   ↑                                                     │
   └─ clauses, canaries, tests, prompts, risks, and runbooks ─┘
```

- **DETECT:** inspect the exact admitted corpus—including the specifications
  themselves—with calibrated semantic lenses and deterministic checks. Preserve
  every emitted candidate, including output from a failed or interrupted
  attempt.
- **CLASSIFY:** prove or refute the candidate from current evidence. Map a real
  finding to an existing clause; use `NEW-CLAUSE` when the approved spec has a
  genuine gap.
- **SPECIFY:** challenge, add, or correct the general, falsifiable clause and
  acceptance criteria before or with the fix. Record why the clause represents
  the approved outcome, what would falsify it, and which independent evidence
  will fail on the defect. Re-plan when the discovery changes scope or
  architecture.
- **FIX:** satisfy the clause in a small vertical slice and sweep the whole
  admitted corpus for sibling violations. Preserve unrelated engineer changes.
- **VERIFY:** use an independent boundary, mutation proof, preservation tests,
  central checks, production-mode build, and exact source/artifact binding.
- **RECORD:** retain finding disposition, clause/criterion links, decisions,
  evidence digests, risks, exceptions, production signals, recovery controls,
  and follow-up ownership. Feed the generalized lesson into future detection.

False positives improve refutation guidance and canaries. False negatives,
escaped defects, flaky or vacuous tests, missed files, and operational incidents
improve clauses, corpus admission, tests, detector calibration, and runbooks.
No historical lesson may become a detector skip list.

## Finite convergence: learning first, then freeze

The learning loop and the stop test have different jobs and MUST NOT be mixed.

### Mutable improvement phase

Findings may change source, specification, acceptance criteria, architecture,
corpus classification, semantic lenses, detector contract, gates, canaries,
toolchain, threat model, or runbooks. Every such change is valuable, but no run
in this phase counts toward any convergence claim.

### Frozen convergence phase

Before a module can be CONVERGED, freeze and content-address, for its commit H:

- exact source tree and admitted target environment;
- approved clauses and acceptance criteria;
- complete tracked-corpus classification and byte/segment assignments;
- semantic lens-to-clause map, deterministic gates, canaries, thresholds, and
  detector configuration (model, prompt hash, temperature, angle list);
- canonical verification commands and artifact identities;
- declared trusted computing base and independent-review boundary;
- production-owner exclusions and every justified `N/A`.

Convergence is decided by the stopping condition below, never by a count of
detector runs. A change to any frozen input creates a new H, and the affected
module's ledger and Tier A state are invalidated (INV-VERIFY-077).

The finite claim is precise: convergence to the frozen, approved contract within
its explicitly admitted environment and trusted computing base. It does not
establish metaphysical absence of defects.

### Stopping condition (INV-VERIFY-053, INV-VERIFY-056)

Module `m` is CONVERGED at commit H when all three conditions hold:

1. Tier A passes on H in a fresh process, with a receipt bound to H, and no Tier
   A row is still awaiting its gate.
2. The ledger for `m` satisfies the integrity rules: zero open binding findings
   at high or critical; zero open binding medium findings from full cycles that
   are not enumerated residuals; up to three enumerated residual mediums, each
   with an owner decision and a Tier C hook (the zero rule does not apply to
   residual mediums); zero unadjudicated critical-category hypotheses; at most one
   redesign; and every CLOSED finding's regression test present, unchanged since
   CLOSE, passing three times in fresh processes, and revert-proven.
3. The cycle budget state is recorded: cycles run (at most M = 3), K detector
   runs per cycle, detector configuration hashes, raw per-run counts, the union
   of findings, the Chapman residual (reported, never gated), and per-module
   recall.

A detector zero does not stop the loop. A binding finding is recorded only with
a reproducing artifact: a failing test, a matching Semgrep rule, or a
deterministic script that exits non-zero. A CLOSE requires a revert-proven test.
A finding, a changed reviewed input, or a failed proof resets the affected module
and returns work to the earliest affected phase.

A fix PR covers at most five binding findings in one module, carries a
revert-proven regression test for each, and merges only with no new binding
finding at high or above. Diff-scoped detector runs use K = 4 when the diff
touches a categorical-high path (tenant predicates, money, auth or session,
official-record writes) and K = 2 otherwise.

The release is CODE-CONVERGED when every module in its profile is CONVERGED at
the same H. The honest claim is "no open binding findings under detectors with
the recorded per-module recall", never "no defects".

### Masterpiece scorecard

"Masterpiece" is defined by three tiers. A tier is met only when every row in it
and below is met on the same commit H. Tier A rows are pure functions of H and
involve no LLM-dependent row. A row is scored only when a registered gate exists
for it; a row marked PENDING-GATE blocks CODE-CONVERGED until its gate lands.

Tier A: CODE-CONVERGED (deterministic, repo-local)

- A1 TypeScript compiles on all surfaces with zero errors. The portal check is a
  real `tsc -b`, not the transpile-only ts-jest run.
- A2 Backend tests and coverage: zero failures; coverage at least 99/99/99/81,
  from the canonical runner receipt bound to H.
- A3 Portal unit tests: zero failures.
- A4 Flutter analyze and tests: zero errors and zero failures.
- A5 Backend mutation score, diff-scoped over an allowlisted module set recorded
  in the receipt. Thresholds ratchet up only, from the first measured run; report
  Stryker high and low at 80 and 60. Gate `[94]` (`scripts/check-mutation-score.mjs`,
  allowlist `backend/mutation-allowlist.json`, per-file baseline
  `backend/.mutation-score-baseline.json`); the canonical backend receipt records the
  allowlist hash and the per-file scores in its `mutation` field.
- A6 Semgrep invariant ratchet: count at most `.semgrep-baseline`, down only. A
  rule edit keeps every fingerprint in `scripts/semgrep-invariants-baseline.json`
  unless its clause changes in the same commit.
- A7 Spec-driven clause coverage: no clause without an enforcing gate beyond the
  ratcheted UNENFORCED baseline, which may only shrink.
- A8 OpenAPI and Dart SDK freshness: zero drift.
- A9 Wire-contract round trip: zero `@db.Decimal` or `@db.Date` fields whose
  serialized type differs from `backend/openapi.json`. PENDING-GATE: gate `[93]`
  enforces a shrink-only known-mismatch list and unmapped list, zero NEW
  mismatches and coverage floors that only rise; the row stays PENDING-GATE until
  both lists in `scripts/wire-contract-baseline.json` are empty.
- A10 Ledger integrity, as in the stopping condition above. PENDING-GATE.
- A11 God-file and bounded-query guards: zero violations.
- A12 Migrations rebuild the schema from empty and match Prisma.
- A13 Skip ratchet: skipped tests may not rise, and every skip carries a ledger
  identifier. PENDING-GATE: gate `[92]` (`scripts/check-skip-ratchet.mjs`) now
  fails any rise, any `.only` and any new unmarked skip, but 48 existing skips
  still carry no `skip-ledger: <id>` marker (baseline debt in
  `scripts/.skip-ratchet-baseline.json`, which may only shrink); the row is
  met when that debt is zero.

Tier B: RELEASE-READY (target environment and human evidence)

- B1 Critical-journey end-to-end tests: zero failures.
- B2 Lab Core Web Vitals: LCP at most 2.5 s, INP at most 200 ms, CLS at most 0.1.
- B3 Accessibility: zero automated axe violations on critical journeys, and a
  manual WCAG 2.2 AA pass on a low-end Android device.
- B4 OWASP ASVS 5.0 Level 2: every Level 2 requirement mapped to evidence or to
  N/A with a reason.
- B5 Restore drill: full restore from the off-platform backup into a clean arm64
  instance, migrations applied, smoke tests green; RPO and RTO recorded.
- B6 Low-end Android and adverse-network measurement, versioned, for each enabled
  journey.
- B7 Zero direct browser Auth calls in production paths.
- B8 Security headers, CSP and pins: pass.
- B9 Release profile approved: journeys, offline portion, languages, providers,
  module set by hash, and hosting target.
- B10 Data-protection pack: DPA template, sub-processor list, 72-hour breach
  runbook, retention schedule for children's data in backups, and registrations
  per tenant country.

Tier C: PRODUCTION-COMPLETE (28-day observation window)

- C1 Android crash rate at most 1.09% overall and at most 8% per model.
- C2 Android ANR rate at most 0.47% overall and at most 8% per model.
- C2b Android memory and bitmap thresholds: tracked now, enforced when Play
  applies them.
- C3 Field Core Web Vitals at p75: LCP at most 2.5 s, INP at most 200 ms, CLS at
  most 0.1.
- C4 Per-journey SLO of 99.5% by default, with declared maintenance windows,
  pending owner confirmation; 99.9% once a second node exists. A spent error
  budget halts releases.
- C5 DORA: all five metrics tracked; change-failure rate at most 5%.
- C6 Zero Sev-1 incidents; every Sev-2 has a ledger entry with a regression test.
- C7 Unknown-unknown intake: a vulnerability disclosure mailbox, scheduled
  fuzzing of parsers and APIs, canary rollout of the native app, and
  reclamation and quota alarms.

A production signal enters the ledger exactly like a detector finding: it binds
only with a reproducing artifact and closes only with a test. It does not reopen
Tier A.

## Evidence and independent review

Use the strongest boundary proportionate to the risk:

- Product code is checked by tests that exercise its public or authoritative
  boundary, not by reimplementing the same logic in a mock.
- A test is mutation-proven by demonstrating RED with the defect and GREEN with
  the correction; preservation mutations prove the fix is not over-broad.
- A verifier is checked with hostile fixtures and positive/negative canaries.
- An evidence parser is attacked with missing, duplicate, stale, substituted,
  reordered, partial, masked, and crash-after-output cases.
- Security-, money-, tenancy-, migration-, governance-, release-, and
  evidence-boundary changes receive a fresh-context independent review.
- The exact tested artifact is promoted; production signals bind to that exact
  artifact and environment.

Verification recursion ends at a named, reviewed trusted computing base. The
loop records the admitted OS/runtime/cryptographic/tool bootstrap rather than
pretending to prove itself infinitely.

### Reachability has two axes

Every finding and every zero claim MUST distinguish two independent facts:

- **Current-impact reachability:** whether the exact active production profile
  lets a real principal, callback, worker, schedule, or provider execute the
  branch now.
- **Activation reachability:** whether the code is compiled, mounted,
  catalogued, shipped, or otherwise admitted for a claimed or intended profile
  and would become executable when its normal activation boundary opens.

A temporary release guard, disabled profile, kill switch, or global deny can
contain current risk and can change a present incident into `FIXED-NOT-LIVE` or
an activation blocker. It is not conformance evidence for the implementation
behind that boundary. Dormant admitted code remains in the audit scope until it
is independently verified, removed from the shipped artifact, or placed out of
scope by the required authorized disposition. Dead code and safely contained
product code are therefore different classifications. A clean sweep that asks
only the first reachability question is incomplete and cannot contribute to the
ledger CLOSE or to Tier A evidence.

## Cross-tool contract

The workflow is tool-neutral. Repository adapters MUST remain thin:

- **Codex:** `AGENTS.md` identifies this workflow, applicable specs, commands,
  and authority. Plans and bounded subagents implement it.
- **Claude Code:** `CLAUDE.md`, scoped `.claude/rules/`, hooks, and skills point
  to the same workflow. Hooks enforce deterministic invariants.
- **Cursor:** `.cursor/rules/*.mdc` points to the same workflow and specs. Saved
  plans, hooks, and CI enforce it; editor checkpoints are not version control.

No adapter may redefine completion, reduce scope, carry a private skip list, or
weaken a gate. Prompts guide agents; version control, schemas, linters, type
checks, tests, hooks, protected branches, CI, deployment controls, and
observability enforce non-negotiable requirements.

## Completion states

- **IMPLEMENTED:** code was written; verification may still be open.
- **VERIFIED:** the applicable acceptance evidence is green on the exact tree.
- **CODE-CONVERGED:** the stopping condition above holds for every module in the
  release profile at the same commit, recorded in a fresh-process receipt.
- **RELEASE-READY:** the exact artifact, migration, configuration, recovery,
  security, and operational evidence are ready for promotion.
- **PRODUCTION-COMPLETE:** the artifact is deployed, critical journeys and SLO
  signals are healthy through the observation window, and follow-ups are owned.
- **FIXED-NOT-LIVE:** repository work is verified but a declared production
  owner action remains. It is never called deployed or closed.

"Masterpiece" without a qualifier means **PRODUCTION-COMPLETE**. The
convergence receipt proves **CODE-CONVERGED** only; it cannot manufacture
credentials, approvals, deployments, store submissions, or production evidence.
