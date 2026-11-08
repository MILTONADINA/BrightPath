-- BP-FEE-POLICY-DRAFT-001 / BP-FEE-POLICY-PUBLISH-001 access hardening, from the
-- PR #438 review (database lens). Additive to 20261107120300 and 20261107120310,
-- which are left unchanged.
BEGIN;

-- 1. Client roles hold no table privileges at all. RLS denies them already; this
--    is the second layer, so a future policy mistake cannot expose versions.
REVOKE ALL ON TABLE public.fee_policy_versions FROM anon, authenticated;

-- 2. The guard resolves no names, but it is pinned like the other functions.
ALTER FUNCTION public.fee_policy_versions_guard() SET search_path = '';

-- 3. The published-version check must see every version. As SECURITY INVOKER it
--    ran as the writing client, and fee_policy_versions_deny_direct hides every
--    version from anon and authenticated, so a draft id passed for an
--    authenticated invoice writer. Running it as the owner makes it see the row.
ALTER FUNCTION public.invoices_fee_policy_version_published() SECURITY DEFINER;

COMMIT;
