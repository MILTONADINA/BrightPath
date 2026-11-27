# Feature: <Human-readable title>

**Feature ID:** <NN>
**BrightPath feature:** <FEATURE-ID>
**Branch pattern:** `feature/<NN>-<short-name>`
**Status:** Draft | Ready | Shipped
**Created:** 2026-10-09
**Input:** <one-line intent: what and why, not stack>
**Graph tasks:** PRODUCT-D1-<FEATURE-ID> (spec) · PRODUCT-D2..D5-<FEATURE-ID> (implementation)
**Depends on:** <feature files that must ship first>
**Related:** PRODUCT_SPEC requirement ids, ADRs, owner decisions

## User Stories
### US-<NN>.1: <title>
**As a** … **I want to** … **So that** …
**Priority:** P1 | P2 | P3
**Independent test:** …
**Acceptance scenarios:** see US-<NN>.1 under Acceptance Criteria

## Requirements
### Functional Requirements
- **FR-001** (<PRODUCT_SPEC requirement id>): …

## Assumptions
## Edge Cases
## Success Criteria
- **SC-001**: measurable outcome
## Data Ownership & Isolation
Tenant / school / resource scope rules, roles and capabilities, delegation ceilings.
## Key Entities
## API Requirements
NestJS operations: method, path, DTO, response, error codes, pagination (<=100), idempotency, rate limits, authorization predicate.
## Screen Requirements
Portal (MUI) and native (Material 3) views with loading / empty / error / offline / denied states; accessibility.
## Data Model Requirements
Tables, columns, constraints, tenant_id, RLS, migrations.
## Security, Privacy & Offline
Threats, PII classes, audit events, offline-capable portion and allowlisted operations (or online-only with reason).
## Non-Functional Requirements
Performance budgets (p95 latency per operation, portal bundle/data budget, cold start and memory on a 2-3 GB RAM Android phone over 3G), scale (records per school/tenant, concurrency), availability and RPO/RTO impact, localisation (locales, scripts, calendars, currency), accessibility level, data retention.
## Observability & Operations
Redacted structured logs, metrics and traces for each operation; alerts and SLO impact; audit events; runbook entries; support tooling.
## Failure Modes & Recovery
Each failure (network loss, provider outage, partial write, duplicate request, concurrent edit, lost response, revoked access mid-flow) with detection, user-visible behaviour, idempotency/reconciliation and recovery steps.
## Rollout, Migration & Feature Flags
Release-profile gating, migration order (expand/contract, backfill, reversibility), data import from existing systems, flag/kill-switch, rollback plan.
## Dependencies, Risks & Open Questions
Upstream/downstream features, platform capabilities, providers and owner decisions; risks with mitigations; open questions with owner and due date.
## Testing Strategy & Quality Gates
Test pyramid for this feature: unit, integration (real PostgreSQL), contract (OpenAPI/generated clients), end-to-end (Playwright), device (Flutter integration), load/performance, security (authz/IDOR/isolation negative cases). Coverage and mutation expectations, lint/typecheck/god-file caps, OpenAPI freshness, the exact CI/local gates that must pass, and canonical backend battery.
## DevSecOps & Supply Chain
STRIDE threat model per operation; OWASP ASVS / API Top 10 mapping; SAST/DAST/semgrep rules touched; secrets handling (never in code, rotation); new dependencies (licence, maintenance, CVE policy, lockfile); SBOM and signed release impact; least-privilege service roles.
## Code Quality & Consistency
Layering (controller -> service -> helper, DTO validation, error envelope and registered error codes), reuse of existing modules/components (name them), naming conventions, file-size caps, generated code untouched, consistency with sibling features.
## UX Content, Design System & Accessibility
Design tokens and components (MUI on web, Material 3 on native), information architecture and navigation, copy and microcopy (plain language, errors that say what to do), localisation and RTL readiness, responsive and low-bandwidth behaviour, WCAG 2.2 AA checks (keyboard, screen reader, contrast, touch targets) with how they are tested.
## Compliance & Data Governance
Data classes and minimisation, lawful basis and consent, retention and deletion, subject access/export, cross-border transfer, processor obligations, audit trail; links to LB-08 decisions.
## Documentation & Support
API documentation (Swagger), admin/teacher guides, runbooks, release notes, training material and support routes updated with this feature.
## Blueprint Reconciliation
BLUEPRINT.md spans behind this feature; every contradiction with PRODUCT_SPEC / owner decisions / release profile and its resolution, or OPEN + decision id.
## Acceptance Criteria (Gherkin)
### US-<NN>.1 — <title>
Scenario per PRODUCT_SPEC acceptance criterion (cite the AC id): Given / When / Then.
## Test Coverage Map
| Scenario | Task | Requirement | AC | Executable anchor |
One row per ac_map entry of every graph task (see features/anchors/<FEATURE-ID>.json).
## Agent implementation request
Copy-paste block: implement this feature per its Test Coverage Map and Definition of Done, layer by layer.
## Definition of Done
- [ ] every anchor implemented and passing in its canonical check
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated
- [ ] isolation / authorization negative tests pass
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
## Out of Scope
Explicit deferrals with links to the owning feature files.
## Release Status
Rows enabled in FIRST_SCHOOL_PORTAL_V1, rows waiting on owner decisions, post-launch rows.
## Masterpiece Conformance
Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in docs/architecture/MASTERPIECE_WORKFLOW.md?
1. Specification integrity: the objective evidence that this spec is the correct, current, complete-enough expression of the intended user and operational outcome (owner decisions, PRODUCT_SPEC, Blueprint spans, observed school workflows, constraints), and the evidence that would prove it wrong (falsifiers).
2. Implementation conformance: the evidence that will prove the change satisfies this spec in the real target environment — requirement → AC → decision → implementation boundary → independent evidence → production signal → recovery control — and how it is detected, contained (flag, profile gate, kill switch) and reversed if wrong.
3. Completion path: what makes this feature IMPLEMENTED, VERIFIED, CODE-CONVERGED, RELEASE-READY and PRODUCTION-COMPLETE (critical journeys, SLO signals, observation window, owned follow-ups); nothing here may be FIXED-NOT-LIVE without a named owner action.

