# PR notes: feature 59 asset and stock model (branch feature/p5-f59-20261110)

Owner-facing notes for the reviewer and the CTO. Not a spec; the spec is
features/feature-59-asset-stock-model.md.

## Rows finished in this round

- FR-003 (BP-BLUEPRINT-0750-001): category policy fields plus a typed
  ASSET.POLICY.INCOMPLETE gate in the asset create path. Commit 9c2155848.
- FR-006 (BP-BLUEPRINT-0752-001): inspected completion with independent
  acceptance, DB trigger, append-only table. Commit 0b706dc01.
- FR-007 (BP-BLUEPRINT-0753-001): custody handover, release and receipt legs.
  Partial: rejected, cancelled and indeterminate outcomes are not built. Commit 8193c40d7.
- FR-008 (BP-BLUEPRINT-0753-001): legal ownership by separately approved
  transaction. Partial: a separate ownership capability is not in RBAC yet, and
  rejected requests are not recorded. Commit f08f819e5.
- Dart SDK and freshness regenerated (commit 89c6250cc). Most of that diff is
  pre-existing drift from origin/dev (academic and alumni operations), not new.

## CTO items from the 09:20 list

- Asset class NULL fails closed with ASSET.CLASS.NOT_ENABLED (done, FR-003 commit).
- ASSET.IDENTITY.CONFLICT and ASSET.CLASS.NOT_ENABLED registered in
  error-codes.ts, plus the new codes (done).
- Dart regeneration and openapi freshness (done, see above).
- Accounting-policy fields (spec open question 1): not built; owner item, logged for the CTO.
- Stock quantity units: spec gap (FR-011/FR-012 do not state the unit rule for
  quantity); noted, not built.
- Legacy columns (assets.current_value, assets.photo_url,
  asset_categories.depreciation_rate, inventory_items.current_stock) still exist
  read-only-by-convention; removal is the contract step, not in this PR.
- Prettier plugin gap: `npx prettier --write` was run on every file this round;
  the CTO should confirm the plugin set at PR time.

## Not done in this round (honest list)

- FR-014 migration (organization_id on maintenance_requests; inventory_items
  organization_id NOT NULL). Not started: rows with NULL organization_id have no
  school link to backfill from, so the NOT NULL needs a data decision first.
  Open question for the CTO.
- Duplicate barcode/serial pre-check migration. Not done. The unique index
  migration 20261110145735_asset_school_identity.sql is already committed on this
  branch and must not be edited; a new migration cannot sort before it and
  stay honest about its timestamp. Current behaviour on duplicates is a raw
  Postgres unique violation at migration time, with no count.

### Runbook: barcode or serial duplicates block asset_school_identity

Detect (read-only, per database):

    SELECT tenant_id, organization_id, barcode, count(*)
      FROM public.assets WHERE barcode IS NOT NULL
     GROUP BY 1, 2, 3 HAVING count(*) > 1;
    SELECT tenant_id, organization_id, serial_number, count(*)
      FROM public.assets WHERE serial_number IS NOT NULL
     GROUP BY 1, 2, 3 HAVING count(*) > 1;

Remediate: the school's asset officer decides which asset keeps the identifier,
then clears or corrects the identifier on the others through the asset update
route, with a recorded reason. Nothing is merged, deleted or deduplicated by a
migration. Re-run the detection until both queries return no rows, then apply
the migration.

## Surfaces out of scope (LB-08, P3)

None of the rows in this round touch applicant, guardian, student or payer
surfaces. The custody, ownership and completion routes are staff-facing.

## Open questions for the CTO

1. Approver capability for ownership: reuse ASSET_ADMIN_ROLES, or add an
   ownership capability to RBAC.md? (FR-008 needs separation from custody.)
2. Custody handover is single-step. Is a receipt step (with reject, cancel and
   indeterminate outcomes) required for release 1, or is the single-step
   handover accepted for the first class?
3. FR-014 backfill source for inventory_items with NULL organization_id.
