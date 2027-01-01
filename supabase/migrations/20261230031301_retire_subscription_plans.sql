-- J100, feature-19 FR-034: the legacy plan table is retired. The plan list is
-- served from the platform price list and no running code reads this table.
-- The table and its rows are KEPT: nothing is deleted, and no money history
-- changes. It refuses to run while a plan feature or a tenant plan still names
-- one of its rows, so nothing is left pointing at a retired plan.
-- Forward recovery: a later migration grants the access again.
DO $$ BEGIN
  IF EXISTS (SELECT FROM public.plan_features f
       JOIN public.subscription_plans p ON p.id = f.plan_id)
     OR EXISTS (SELECT FROM public.tenant_plans t
       JOIN public.subscription_plans p ON p.id = t.plan_id)
  THEN
    RAISE EXCEPTION 'subscription_plans is still referenced: move those rows first'
      USING ERRCODE = '55000';
  END IF;
END $$;
REVOKE ALL ON public.subscription_plans FROM PUBLIC, anon, authenticated, service_role;
COMMENT ON TABLE public.subscription_plans IS
  'Retired (feature-19 FR-034). Rows are retained; no role reads or writes them.';
