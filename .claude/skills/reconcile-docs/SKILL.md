---
name: reconcile-docs
description: Diff the documentation against measured code reality and patch the docs. Use when the user says "reconcile docs", after any audit phase closes findings, or for Phase 8.
---
1. Load the measured truth: docs/audit/GROUND_TRUTH.md + docs/audit/findings/*.
2. For each target doc — docs/STACK_GAPS.md, docs/TECH_DEBT.md, BLUEPRINT.md,
   docs/architecture/MULTI_SURFACE_BLUEPRINT.md, CLAUDE.md, RULES.md, runbooks,
   READMEs — list every factual claim (counts, statuses, scores, stack facts)
   that disagrees with the measured truth. That list IS the work order.
3. Dispatch the `docs-reconciler` agent with the work order. Its iron rules
   apply: no score changes without evidence links; every touched row gets
   "MEASURED <date>, evidence: <link>"; smallest-diff edits.
4. Known stale facts to hunt every time: Render→VERCEL, Prisma 6→7, "56 portal
   routes"→~360, path-to-regexp residual→8.4.2, role names vs
   backend/src/auth/app-roles.ts, coverage policy (backend 99/99/99/80 +
   ratchet for portal/flutter).
5. Regenerate Swagger (cd backend && npm run swagger) and verify openapi.json
   path count matches the documented endpoint claims.
6. Output: list of files patched + every status change with its evidence link
   → docs/audit/findings/docs-reconciliation.md.
