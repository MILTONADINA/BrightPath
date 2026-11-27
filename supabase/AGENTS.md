# Supabase Guidelines

## Schema and authorization

- All database changes go through `supabase/migrations/`, named `YYYYMMDDHHMMSS_description.sql`.
- Enable RLS on new tables. Tenant-scoped transactional tables include `tenant_id`; a global/public/provisioning/control-plane table needs a closed catalogue class, server-derived scope and independently reviewed authorization contract.
- RLS protects non-bypass roles independently; backend Prisma's `service_role` bypasses it. RLS cannot repair an unscoped backend query.
- `supabase/config.toml` is generated and must not be hand-edited. Client business-data access remains mediated by NestJS.
- Applying production migrations is a separate owner-authorized operation under the applicable reviewed runbook; local migration authoring does not authorize a production push.

## Edge Function correctness

Supabase JS operations can resolve with `{ error }` rather than throwing. Check
every write whose loss could leave money, authentication or entitlement state
inconsistent, including `.insert()`, `.update()` and `.rpc()` calls.

When changing Edge exposure or deployment, use the accepted surface/security
contract and the function's containment/deployment runbook. A disabled endpoint
does not prove its implementation conforms, and source changes do not prove a
deployment is live.

## Tests

From the repository root, use the repository-owned runner:

```bash
bash scripts/test-edge-functions.sh supabase/functions/<fn>/<test>.ts
```

It freezes `deno.lock`, clears the application environment and grants only
the repository reads and environment names required by the tests. Do not
replace it with `--allow-all` or `--no-lock`; retained `--no-check` addresses
the recorded npm:@types/node resolution defect.

Use the relevant Edge or migration section of `docs/audit/VERIFICATION.md` for
canonical evidence. Paths in this guide are repository-root-relative.
