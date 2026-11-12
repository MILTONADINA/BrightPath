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

## FR-014 school scope (round 3)

- Migration 20261110170744_inventory_maintenance_school_scope.sql adds
  maintenance_requests.organization_id and makes inventory_items.organization_id
  NOT NULL. Backfill only where the school is unambiguous (reporter's school,
  else the tenant's single leaf school). Nothing is guessed.
- Inventory and maintenance services now predicate tenant AND school on every
  read and write; creates file the row under a named, in-scope school, or the
  only school; otherwise 422 ASSET.INVENTORY.SCHOOL_REQUIRED or
  MAINTENANCE.REQUEST.SCHOOL_REQUIRED.
- Portal gap: the inventory and maintenance create forms do not send
  organization_id yet; a group-root admin in a multi-school tenant gets the 422
  until the portal adds a school picker. Single-school tenants are unaffected.

### Runbook: inventory_items with no school block the FR-014 migration

The migration stops with `ASSET.INVENTORY.SCHOOL_UNKNOWN: N inventory_items rows`.
Detect (read-only):

    SELECT tenant_id, id, item_name FROM public.inventory_items
     WHERE organization_id IS NULL ORDER BY tenant_id;

Remediate: the school's store keeper names the owning school for each row
(`UPDATE public.inventory_items SET organization_id = <school id> WHERE id = <item id>`),
then re-run the migration. Legacy maintenance_requests rows left with a NULL
organization_id are visible to tenant-wide grants only; assign them the same way.

## Stock ledger (round 3): FR-009, FR-011, FR-012, FR-017

- Migration 20261110172217_stock_ledger.sql: stock_movements, stock_reservations,
  stock_counts, stock_variances, stock_corrections (RLS on, tenant_id and school
  leaf, service_role only). Append-only by BEFORE UPDATE OR DELETE and BEFORE
  TRUNCATE triggers plus REVOKE of UPDATE/DELETE/TRUNCATE from service_role; a
  reservation moves only HELD -> RELEASED | CONSUMED by state_version.
  store_items gains asset_class_code (NULL = unclassified, fails closed).
- Routes under /assets/stores: POST movements, POST reservations, GET
  items/:id/balance, PUT items/:id/class, POST counts, POST
  variances/:id/corrections. store_items.current_quantity is not written by any
  of them.
- Known gap: PATCH /assets/stores/items/:id (updateItemQuantity) still overwrites
  current_quantity directly. Spec FR-011 says a count must not overwrite it; the
  portal still calls that route, so it is not removed here. CTO decision needed.
- Items need a class before they can carry a ledger. Only ORDINARY_FURNITURE is
  enabled, so every existing consumable (stationery, cleaning stock) is refused
  until the owner defines an enabled class for it. Open question below.
- Capabilities: backend/src/common/capabilities/asset-stock.capabilities.ts.
  OWNER-GRANT-001 has no grant store, so assets/asset-capability.helper.ts maps
  each capability to school-scoped role rows as a transitional grant source; a
  capability with no mapping is refused.

## Policy versions and approval declarations (round 3): FR-002, FR-013

- Migration 20261110174304_asset_policy_versions.sql: asset_class_policy_versions
  (immutable, no overlapping window per category and school, class copied from
  the category) and asset_class_approval_declarations (immutable, recipe_digest).
- Routes: POST/GET /assets/categories/:id/policy-versions and POST/GET
  /assets/classes/:classCode/approval-declarations.
- Not built (owner items): accounting-policy fields (spec open question 1). A
  version carries accounting_policy_ref as an opaque reference only, so
  GET /assets/:id/valuation is not built; no code values an asset from
  asset_categories.depreciation_rate (grep finds no use in backend/src).
- Not wired yet: assertCategoryOperable still reads the legacy category columns;
  it does not yet prefer the in-force policy version. Declarations are recorded
  and listed but custody and ownership approvals do not yet read them.

## Not done in this round (honest list)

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

0. Which asset class do ordinary consumables (stationery, cleaning stock) belong
   to? Only ORDINARY_FURNITURE is enabled, so they cannot carry a ledger yet.

1. Approver capability for ownership: reuse ASSET_ADMIN_ROLES, or add an
   ownership capability to RBAC.md? (FR-008 needs separation from custody.)
2. Custody handover is single-step. Is a receipt step (with reject, cancel and
   indeterminate outcomes) required for release 1, or is the single-step
   handover accepted for the first class?
3. (answered by the CTO 09:20 list; built as above.) FR-014 backfill source.
4. FR-006 completion corrections: `POST /maintenance/work-orders/:id/completion-corrections`
   is built (append-only superseding row, intent replay/409, audit in the same
   transaction) but the spec's API table does not list it, so its capability
   `asset.maintenance.completion.correct` has no grant source and every caller
   is refused. Who may correct a completion, and must the corrector differ from
   the original acceptor?
5. FR-006 `GET /assets/:id/maintenance` (asset maintenance chain for the asset
   detail screen) uses the new capability `asset.maintenance.read`, ungranted
   like the other feature-59 reads (OWNER-GRANT-001). The portal tab shows the
   denied state until a grant source exists.
6. FR-006 return to service: the in-service statuses are taken from what the
   backend writes today (available, assigned, in_use, in_storage); under_repair,
   disposed and missing are out of service. Is in_storage "in service"?
7. FR-006 school-local instant: organizations has no timezone column, so the
   tenant timezone is used for every school of a tenant. Should schools carry
   their own timezone?
8. FR-002 accounting-policy versions: `public.accounting_policy_versions` and
   `POST /assets/accounting-policy-versions` are built (immutable, leaf-scoped,
   idempotent, audited), and a class policy can link one version
   (`accountingPolicyVersionId`, same school and same `accountingPolicyRef`).
   The method/rounding vocabulary is undecided (LB-07-FINANCE), so the publish
   capability `asset.accounting.policy.publish` is ungranted and valuation
   still answers POLICY_MISSING (new typed reasons
   ACCOUNTING_VERSION_NOT_IN_FORCE and ACCOUNTING_METHOD_UNDECIDED); no
   depreciation is computed. Versions are keyed by a `policy_ref` (the name
   class policies already carry) so windows do not overlap per policy per
   school: confirm that key, and the method and rounding vocabularies.
