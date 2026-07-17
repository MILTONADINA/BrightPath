-- R38 (deterministic missing-unique-index drain): enforce "exactly one current
-- academic year per tenant". academic-years.service.ts create()/update() unset
-- is_current on the tenant's other years then write the target inside a READ
-- COMMITTED $transaction, and the code comment (R17-04) names this partial unique
-- index as the durable backstop — but it was never applied. Two concurrent
-- activations each unset the OTHER's not-yet-committed row and both commit
-- is_current=true → two current years, making downstream
-- findFirst({tenant_id,is_current:true}) (boarding/prefect/subject-combination/
-- activities) nondeterministic. With this index the losing activation fails
-- P2002 (mapped to 409 by the global prisma-error filter) instead.
--
-- NOTE (owner): if a tenant already has >1 is_current row the build fails; keep
-- the most-recent and unset the rest first.
CREATE UNIQUE INDEX IF NOT EXISTS academic_years_one_current_per_tenant
  ON public.academic_years (tenant_id)
  WHERE is_current = true;
