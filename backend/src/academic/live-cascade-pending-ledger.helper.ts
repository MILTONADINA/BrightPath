/**
 * THE DRIFT LEDGER for live-cascade-children.helper.ts.
 *
 * `APPLIED_THROUGH` is the timestamp of the last migration the vendored DDL
 * reaches, and `PENDING_LEDGER_CHILDREN` names the map entries whose cascade is
 * declared by a migration AFTER it, so the parsed DDL cannot back them yet.
 *
 * Both constants live here so the in-mount spec (which proves the ledger is
 * complete) and the repository-level test that reads the named migrations
 * (INV-VERIFY-097: supabase/migrations is outside the backend mount) share one
 * source.
 */
export const APPLIED_THROUGH = '20260726140338';

export const PENDING_LEDGER_CHILDREN: Readonly<Record<string, string>> = {
  fee_policy_versions:
    '20261107120320_fee_policy_versions_tenant_integrity.sql',
};
