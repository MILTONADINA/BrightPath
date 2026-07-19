-- R17-04 (deterministic missing-unique-index drain): enforce "exactly one
-- current term per tenant". terms.service.ts create()/update() unset is_current
-- on the tenant's other terms then write the target inside a READ COMMITTED
-- $transaction, mirroring academic-years.service.ts — but two concurrent
-- activations can each unset the OTHER's not-yet-committed row and both commit
-- is_current=true → two current terms, making downstream
-- findFirst({tenant_id,is_current:true}) nondeterministic. With this partial
-- unique index the losing activation fails P2002 (mapped to 409 by the global
-- prisma-error filter) instead of producing a second current term. Mirrors
-- 20260718030000_academic_years_one_current_unique_index.sql.
--
-- OWNER-GATED: apply via `supabase db push`. Dedupe first so the CREATE UNIQUE
-- INDEX does not fail on tenants that already hold >1 current term: keep the
-- most-recently-created current term per tenant, unset is_current on the rest.
UPDATE public.terms t
SET is_current = false
WHERE t.is_current = true
  AND t.id <> (
    SELECT keep.id
    FROM public.terms keep
    WHERE keep.tenant_id = t.tenant_id
      AND keep.is_current = true
    ORDER BY keep.created_at DESC, keep.id DESC
    LIMIT 1
  );

CREATE UNIQUE INDEX IF NOT EXISTS terms_one_current_per_tenant
  ON public.terms (tenant_id)
  WHERE is_current = true;
