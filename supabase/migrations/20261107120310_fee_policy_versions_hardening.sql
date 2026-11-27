-- BP-FEE-POLICY-DRAFT-001 / BP-FEE-POLICY-PUBLISH-001 hardening, from the PR #438
-- review (database lens). Additive to 20261107120300_fee_policy_versions.sql,
-- which is left unchanged.
BEGIN;

-- 1. Published versions are retained records. Row triggers do not fire on
--    TRUNCATE, and service_role holds Supabase's default ALL, so two layers:
--    service_role loses TRUNCATE, and a statement-level BEFORE TRUNCATE trigger
--    refuses it for every other role, the table owner included.
REVOKE TRUNCATE ON TABLE public.fee_policy_versions FROM anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.fee_policy_versions_reject_truncate()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION '% is a retained record (TRUNCATE)', TG_TABLE_NAME
    USING ERRCODE = 'check_violation';
END;
$$;
REVOKE ALL ON FUNCTION public.fee_policy_versions_reject_truncate() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS fee_policy_versions_no_truncate ON public.fee_policy_versions;
CREATE TRIGGER fee_policy_versions_no_truncate
  BEFORE TRUNCATE ON public.fee_policy_versions
  FOR EACH STATEMENT EXECUTE FUNCTION public.fee_policy_versions_reject_truncate();

-- 2. updated_at is maintained by the database on every write, not left at its
--    insert default.
CREATE OR REPLACE FUNCTION public.fee_policy_versions_touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.fee_policy_versions_touch_updated_at() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS fee_policy_versions_touch_updated_at ON public.fee_policy_versions;
CREATE TRIGGER fee_policy_versions_touch_updated_at
  BEFORE UPDATE ON public.fee_policy_versions
  FOR EACH ROW EXECUTE FUNCTION public.fee_policy_versions_touch_updated_at();

-- 3. An invoice references a published version only. The composite foreign key
--    already proves same-tenant and existence, but it cannot see status, so this
--    trigger refuses a draft. Published rows are immutable, so checking at write
--    time is sufficient.
CREATE OR REPLACE FUNCTION public.invoices_fee_policy_version_published()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.fee_policy_version_id IS NOT NULL AND EXISTS (
    SELECT 1
      FROM public.fee_policy_versions AS v
     WHERE v.id = NEW.fee_policy_version_id
       AND v.status <> 'published'
  ) THEN
    RAISE EXCEPTION 'an invoice may reference only a published fee policy version'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.invoices_fee_policy_version_published() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS invoices_fee_policy_version_published ON public.invoices;
CREATE TRIGGER invoices_fee_policy_version_published
  BEFORE INSERT OR UPDATE OF fee_policy_version_id, tenant_id ON public.invoices
  FOR EACH ROW EXECUTE FUNCTION public.invoices_fee_policy_version_published();

COMMIT;
