# F1 owner patch: what it changes (ledger BM-213, b1229)

Patch: `docs/evidence/platform-price-list-f1-owner.patch`. Cut against `dev` `bbd700918d`. Not applied to any file.

Purpose: the price list tables fail the migration RLS lint and the migration review (finding F1). The files the patch
touches are owner-owned (gate pin, allowlist, generated declarations, existing migrations).

## Changes (six files)

| File | Change |
|------|--------|
| `scripts/migration-rls-control-plane-allowlist.json` | Adds six `PLATFORM_CONTROL_PLANE` entries: `platform_price_approvals`, `platform_price_drafts`, `platform_price_list_versions`, `platform_pricing_publications`, `platform_region_map_versions`, `platform_trial_term_versions`. |
| `scripts/check-migration-rls.mjs` | Allowlist pin: size 126 to 132, with the new SHA-256. |
| `supabase/migrations/20261223231700_platform_pricing.sql` | Four `PLATFORM_CATALOGUE` header lines. In `platform_pricing_publish`, the dynamic `EXECUTE format(...)` becomes three static per-kind branches (the lint cannot replay dynamic SQL). `20261223232100` replaces this function later in the chain. |
| `supabase/migrations/20261223231900_platform_price_list_lifecycle.sql` | Two `PLATFORM_CATALOGUE` header lines. |
| `scripts/migration-review-declarations.json` | The tenancy lifecycle restore note also names `20261223232000`, `20261223232200` and `20261223232400` (generated). |
| `supabase/migrations/20261110124452_36_tenancy_lifecycle.sql` | The same list in its generated comment block. |

## Differences from the previous cut

- Dropped the `20261110124439` finance ledger hunk and its declarations hunk: `dev` already has that text.
- Added `20261223232400_platform_school_offer_school_scope` to the restore note (a newer migration).
- Recomputed the pin (was 123 to 129).

## Before applying

- It edits existing migrations. Apply only if none of the edited migrations has been applied to a tracked database. This
  was **not verified**.
- The pin is stale as soon as `dev` changes the allowlist again. Recompute `ALLOWLIST_SIZE` and `ALLOWLIST_SHA256` at
  the head you apply it to.

## Checks

- `node --test docs/evidence/platform-price-list-f1-owner-patch.test.mjs` runs `git apply --check`. It fails once the
  patch is applied (the patch is then spent), so delete it with the patch or leave it unregistered.
- Tried in a throwaway worktree with the patch's content: RLS lint PASS, migration review PASS, restore notes 0
  problems, declarations 0 differ. Gate `[31]` and the SQL behaviour of the edited function were not run.
