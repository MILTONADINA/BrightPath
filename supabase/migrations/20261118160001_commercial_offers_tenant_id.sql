-- op-rls (2026-11-18), independent review of the RLS classification: every
-- commercial_offers row is addressed to exactly one tenant (eligible_tenant_id
-- NOT NULL REFERENCES tenants), so it is tenant-owned data authored by platform
-- operators, not tenant-free catalogue data. Class (a): the column becomes
-- tenant_id (already NOT NULL, FK to tenants, and leading the existing
-- idx_commercial_offers_tenant_state index), and the table leaves the
-- control-plane allowlist. The Prisma field keeps its API name
-- eligible_tenant_id through @map("tenant_id"); the wire contract is unchanged.
-- The tenant read path already predicates it from the server-validated
-- principal (commercial-offer.service.ts offersForTenant). RLS stays enabled
-- with the restrictive constant-deny policy for anon and authenticated.
-- Reversal: ALTER TABLE public.commercial_offers RENAME COLUMN tenant_id TO eligible_tenant_id;
BEGIN;

ALTER TABLE public.commercial_offers RENAME COLUMN eligible_tenant_id TO tenant_id;

COMMIT;
