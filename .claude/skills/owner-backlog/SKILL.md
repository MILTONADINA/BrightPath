---
name: owner-backlog
description: Compute the full owner-gated backlog from ground truth — pending DB migrations (local supabase/migrations vs applied), stale edge-function deploys, and open owner account/secret actions. Use at loop convergence, when Milton asks "what do I need to do", or before any launch/readiness conversation. Replaces hand-tracked prose scattered across memory files.
---

# owner-backlog — everything only Milton can apply

Three owner-gated categories. Compute each from ground truth, never from memory
prose (memories go stale; the repo and the linked project do not).

## 1. Pending migrations (`supabase db push`)

Local ground truth:
```bash
ls /Users/milto/Projects/BrightPath/supabase/migrations/ | sort | tail -30
```
Applied ground truth (Supabase MCP): use the `list_migrations` tool
(claude.ai Supabase server — load via ToolSearch if deferred). No MCP →
ask Milton to run `supabase migration list --linked` and paste.

Diff them: local files whose version prefix is absent from the applied list =
PENDING. For each pending one, read its header comment and classify:
- **safe** (new index/unique constraint/new table) — apply any time;
- **guarded-zone** (touches RLS/GRANT/SECURITY DEFINER — run the
  `rls-migration-reviewer` agent first per repo policy);
- **destructive/backfill** — needs a maintenance window; say so.

Emit: `supabase db push` readiness + per-migration one-liners.

## 2. Stale edge deploys

Invoke the `edge-deploy-drift` skill (it owns this computation). Include its
money-path-first output verbatim in the report.

## 3. Account/secret actions (the only category memory may seed)

Check the standing items and report only the still-open ones:
- GitHub Actions billing/quota (blocks CI when exhausted — verify with
  `gh run list --limit 5 --json conclusion,status,name` before claiming);
- Vercel env additions (`VERCEL_TOKEN` for portal auto-deploy, `ENCRYPTION_KEY`
  edge secret) — verify against the Vercel MCP env listing where possible;
- any token/key rotation noted as pending in the latest handoff memory.

## Output

One consolidated checklist, ordered by risk (money-path edge deploys first,
then migrations, then account actions), each line = the exact command Milton
runs + a one-sentence why. End with what is explicitly NOT owner-gated (so the
list stays credible).
