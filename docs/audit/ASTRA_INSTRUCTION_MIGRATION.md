# Astra Instruction Migration Audit

Date: 2026-09-19

## Scope and basis

Read [OpenAI's Astra guidance](https://developers.openai.com/blog/rethinking-skills-and-prompts-for-gpt-6-astra) before auditing. This migration edits existing instructions while preserving project governance.

The active checkout initially contained one root `AGENTS.md` and 14 skills under `.claude/skills/`. There were no repository `.codex/skills/` or `.agents/skills/` directories and no bundled supporting files inside the skill directories. Referenced canonical procedures, verification-gatekeeper instructions, dispatch metadata and instruction guards were inspected where relevant. Separate `.claude/worktrees/` checkouts, dependencies/build output, global skills and installed plugins were excluded. Original skill names and canonical files are retained; the verification follow-up below adds Codex discovery links.

All 15 original entrypoints already had working-tree changes. Counts below compare this task's starting files, not Git HEAD; prior changes were preserved.

## Main issues identified before editing

- Root guidance repeated architecture rules and mixed specialized procedures with universal constraints.
- Every skill required a broad reading stack; several repeated lengthy ordered control questions.
- Verification skills overlapped and could encourage redundant runs.
- Lifecycle checks enforced duplicated wording and boilerplate rather than allowing references to canonical authority.
- Completion and existing authorization were less explicit than production and evidence boundaries.

## Changed entrypoints

| File or skill | Before lines | After lines | Main change |
|---|---:|---:|---|
| `AGENTS.md` | 437 | 211 | Contextual references, scoped knowledge and completion |
| `.claude/skills/audit-loop/SKILL.md` | 60 | 30 | Shared round contract; remove repeated questions |
| `.claude/skills/ci-health/SKILL.md` | 32 | 32 | Specific trigger; contextual policy references |
| `.claude/skills/docker-verify/SKILL.md` | 59 | 34 | Backend-specific trigger; shared evidence rules |
| `.claude/skills/edge-deploy-drift/SKILL.md` | 43 | 42 | Contextual runbooks; retain exact-artifact controls |
| `.claude/skills/gap-close/SKILL.md` | 39 | 37 | Closure outcomes replace fixed itinerary |
| `.claude/skills/masterpiece-round/SKILL.md` | 113 | 93 | Retain orchestration; remove repeated reading/questions |
| `.claude/skills/no-score-inflation/SKILL.md` | 40 | 38 | Claim requirements replace reasoning sequence |
| `.claude/skills/owner-backlog/SKILL.md` | 67 | 54 | Remove repeated questions and universal reading |
| `.claude/skills/pentest/SKILL.md` | 43 | 44 | Preserve authorization; clarify completion |
| `.claude/skills/prod-triage/SKILL.md` | 34 | 34 | Contextual incident references; read-only completion |
| `.claude/skills/q-status/SKILL.md` | 46 | 45 | Scope-driven references; preserve invocation policy |
| `.claude/skills/reconcile-docs/SKILL.md` | 46 | 43 | Evidence outcomes replace ordered recipe |
| `.claude/skills/split-god-file/SKILL.md` | 35 | 31 | Preservation constraints replace inspection recipe |
| `.claude/skills/verify/SKILL.md` | 55 | 51 | Preserve reviewer; clarify evidence reuse and completion |

Skill roots total **712 → 608 lines**. Counts describe the change, not a minimum-size target.

## Context moved out of the root

| New file | Lines | Content |
|---|---:|---|
| `backend/AGENTS.md` | 55 | DTO/API controls, data semantics, canonical Docker verification and coverage |
| `apps/flutter/AGENTS.md` | 44 | Native credentials, offline implementation, pinning/update controls and commands |
| `supabase/AGENTS.md` | 36 | Migration/RLS rules, resolved errors and locked Edge tests |
| `docs/contributing/REPOSITORY_REFERENCE.md` | 66 | Surface/route ownership and architecture-document index |

Skills use existing canonical documentation for conditional detail. `audit-loop` links directly to `masterpiece-round/SKILL.md`; `docker-verify` links to `verify/SKILL.md`. These are file references, not mandatory host-specific skill invocations. No new procedural reference directories were needed. The verification follow-up adds only invocation-policy metadata for `q-status`.

Also changed:

- `docs/architecture/MASTERPIECE_WORKFLOW.md` and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`: control-question answers now apply at governed lifecycle decisions, retaining both questions and evidence order.
- `scripts/check-masterpiece-lifecycle.mjs` and its existing test: allow contextual adapter references while retaining canonical-question, authority, decision-boundary, convergence and unsafe-instruction checks.
- `docs/audit/ASTRA_INSTRUCTION_MIGRATION.md`: this report.

## Removed and retained instructions

Removed blanket reading stacks, duplicate control-question prompts, the repeated root do/don't table, generic inspect/search/review recipes, dated audit anecdotes and tool-specific resume micromanagement. Relevant handoff context still supports the active user request.

Retained MUI/native boundaries, NestJS and BFF authority, credential custody, generated-code restrictions, explicit backend scope despite RLS, migration controls, profile/offline requirements, low-end-device evidence, endpoint DTOs, coverage/environment isolation, Semgrep and size ratchets, protected branches, evidence provenance, mutation proof, independent adjudication, the `verification-gatekeeper` role and frozen zero/repeat rules. No model-selection or cost-routing policy changed.

`ci-health`, `edge-deploy-drift`, `pentest`, `prod-triage` and `q-status` remain mostly unchanged in size: their target identity, privacy, evidence labels and authorization rules are substantive. Detailed orchestration remains where it defines the skill's purpose.

## Decision boundaries and behavior to review

- Authorized implementation continues through relevant validation and repairs introduced by the change. Existing applicable authorization need not be requested again. This does not assume all local commands are isolated from production.
- Production, secrets, destructive/irreversible effects, material product/security/retention/interface decisions and pentest target/intensity expansions retain owner boundaries. Read-only skills remain read-only.
- `split-god-file` prohibits unrequested commits/pushes/deployments rather than blocking already-authorized Git work.
- `docker-verify` now selects canonical backend proof; other surfaces use `verify`. Compatibility names remain intact.
- Graph selection applies to governed work. An instruction-only migration or status request does not launch the development backlog. Local completion is distinct from graph admission, convergence and production completion.
- Control questions are evidence obligations at lifecycle decisions, not a repeated verbal ritual before each read/edit. Specification integrity still precedes implementation conformance.
- Evidence reuse requires current bindings accepted by the canonical battery. Required fresh-process reviews/repeats remain required.
- `CLAUDE.md` and Cursor instructions were not independently migrated. Their existing copies remain; protected-branch sections are still identical between root files.
- These edits change graph-bound instruction inputs. Historical graph receipts are not presented as current-source proof; this migration does not claim graph admission or application readiness.

## Validation

- Lifecycle guard suite: **28/28 PASS**, including hostile canonical-question, authority-link, convergence and unsafe-instruction cases, plus contextual-adapter acceptance.
- Current lifecycle checker and spec traceability checker: **PASS** after substantive edits.
- Existing historical-loop authority test: **1/1 PASS**.
- Existing shared-verification-battery wiring test: **1/1 PASS**.
- Modified/new local Markdown links resolve. Root topology and hosting compatibility checks pass. `git diff --check` passes for modified tracked files.
- Skill Creator's validator accepts **13/14** roots. Its allowed-key list rejects the pre-existing Claude `disable-model-invocation: true` field on `q-status`; YAML, required fields and preservation of that explicit-only policy were separately checked. The field was retained. The actual Codex loader subsequently accepted all 14 skills with no errors; Codex's explicit-only policy is configured separately as described below.
- Independent review checked root requirement retention; its endpoint-validation and all-journey performance wording findings were corrected.
- No full application suite, graph runtime battery, provider mutation, deployment or model-backed skill evaluation was run for this migration.

## Verification follow-up

The requested read-back review found and corrected two gaps:

1. `INV-VERIFY-052` still contained the old per-action control-question wording while `MASTERPIECE_WORKFLOW.md` contained the contextual wording. The normative clause now agrees with the workflow. Existing checks had not detected this prose inconsistency; explicit read-back confirmed the correction.
2. The revised skills were still only in Claude's discovery location. Added 14 relative directory links at `.agents/skills/<name>` pointing to the corresponding `.claude/skills/<name>` directory. This supplies Codex discovery without duplicating skill content or changing Claude's paths. Added `.claude/skills/q-status/agents/openai.yaml` with `policy.allow_implicit_invocation: false`, retaining explicit-only behavior for both hosts. These use the documented [Codex discovery and invocation-policy mechanisms](https://learn.chatgpt.com/docs/build-skills).

The actual installed Codex app server's metadata-only `skills/list` call, with this repository as its working directory and `forceReload: true`, returned all **14 skills**, each `scope: repo` and `enabled: true`, with **zero load errors**. This validates discovery and parsing without starting a model task. The API does not expose invocation-policy enforcement; the `q-status` policy was checked against the documented YAML contract, not a model-backed invocation test.

Fresh verification also passed all **28 lifecycle tests**, the lifecycle and spec-traceability checkers, Markdown links, skill metadata, protected-branch parity and whitespace checks. Two independent reviews compared the retained before-images with the current root/scoped guides and all 14 skills; neither found additional lost material requirements or instruction regressions.

The follow-up adds 15 repository entries (14 discovery links and one policy file); root and skill line counts above are unchanged. Private discovery evidence is retained at `/var/folders/s6/3_bslrcn07bbyv1133s8kfkw0000gn/T/brightpath-astra-review-rt9rx3ij/codex-discovery-verification.json`.
