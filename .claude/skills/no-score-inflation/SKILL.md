---
name: no-score-inflation
description: Use when auditing or updating BrightPath quality, closure, or readiness claims.
---

# BrightPath claim-integrity adapter

Use `docs/architecture/MASTERPIECE_WORKFLOW.md` for completion semantics,
the applicable clauses in `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`
for requirements, and `docs/audit/VERIFICATION.md` for canonical evidence.

Apply this guard to every score increase, finding/register closure,
zero-finding statement, pass claim, readiness label, deployment claim, or live
production assertion.

## Claim requirements

- An exact subject, normative clause, and observable acceptance criterion.
  A wrong or ambiguous requirement needs correction before it can support a
  claim. Keep implemented, verified, code-converged, release-ready,
  `FIXED_NOT_LIVE`, and production-complete distinct.
- Canonical independent evidence binding the exact source, artifact,
  environment, and configuration, with command identity, exit status, complete
  retained output, time, and relevant tool/runtime identity. Reuse valid current
  receipts; missing proof calls for the applicable check within authorized scope.
- Mutation-sensitive checks without skips, suppressions, narrowed scope, stale
  baselines, moving source, missing artifacts, or author-only assertions.
- For production claims, provider/runtime evidence, observation window,
  production signal, and recovery control; repository evidence is insufficient.

Complete the review by citing current evidence next to each supported claim or
retaining the lower truthful status and naming the missing proof. This skill
does not itself authorize production actions or evidence-generating side effects.

Never estimate upward, copy a historical score, convert containment into
conformance, or weaken the measurement to justify the desired label. The
ledger CLOSE conditions and a fresh-process Tier A receipt on the same commit
govern code convergence (docs/architecture/MASTERPIECE_WORKFLOW.md); prose cannot
substitute for those machine transitions.
