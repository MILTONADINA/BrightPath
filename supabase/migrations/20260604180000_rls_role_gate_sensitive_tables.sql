-- ============================================================================
-- Audit #14 (targeted): the most SENSITIVE tenant tables (payment-gateway
-- secrets, bank accounts, children's medical records) were readable/writable by
-- ANY tenant member — the blanket FOR ALL / per-command policies checked only
-- tenant membership, not role. Add an intra-tenant ROLE gate so a low-privileged
-- member (teacher/student/parent) cannot read/write them. Defense-in-depth:
-- clients use the NestJS backend (RolesGuard) for business data, but direct
-- Supabase access must also be role-gated.
--
-- Scope: the highest-sensitivity subset. The broader 178-table per-command
-- split remains a separate follow-up; tenant isolation already holds elsewhere.
-- ============================================================================

-- Helper: true iff the caller holds ANY of the given roles IN THEIR OWN TENANT.
-- SECURITY DEFINER so it bypasses RLS on user_roles; not PostgREST-exposed.
CREATE OR REPLACE FUNCTION public.user_has_role(p_roles text[])
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    WHERE ur.user_id = (SELECT auth.uid())
      AND ur.tenant_id = public.get_user_tenant_id()
      AND lower(ur.role::text) = ANY (SELECT lower(r) FROM unnest(p_roles) AS r)
  );
$$;
REVOKE ALL ON FUNCTION public.user_has_role(text[]) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.user_has_role(text[]) FROM anon, authenticated;

-- Financial / integration-secret tables: admin/owner/finance roles only.
DO $mig$
DECLARE
  t text;
  fin text := $$ARRAY['owner','school_owner','org_admin','admin','school_admin','bursar','finance','university_bursar']$$;
  tbls text[] := ARRAY[
    'bank_accounts','payment_gateway_settings',
    'mpesa_settings','sms_settings','whatsapp_settings'
  ];
  p text;
BEGIN
  FOREACH t IN ARRAY tbls LOOP
    -- drop every existing policy on the table (names vary: *_tenant_iso, *_select_tenant, ...)
    FOR p IN SELECT policyname FROM pg_policies WHERE schemaname='public' AND tablename=t LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', p, t);
    END LOOP;
    EXECUTE format($f$
      CREATE POLICY %1$s_role_select ON public.%1$I FOR SELECT
        USING ((tenant_id = public.get_user_tenant_id() AND public.user_has_role(%2$s)) OR public.is_platform_admin());
      CREATE POLICY %1$s_role_insert ON public.%1$I FOR INSERT
        WITH CHECK ((tenant_id = public.get_user_tenant_id() AND public.user_has_role(%2$s)) OR public.is_platform_admin());
      CREATE POLICY %1$s_role_update ON public.%1$I FOR UPDATE
        USING ((tenant_id = public.get_user_tenant_id() AND public.user_has_role(%2$s)) OR public.is_platform_admin())
        WITH CHECK ((tenant_id = public.get_user_tenant_id() AND public.user_has_role(%2$s)) OR public.is_platform_admin());
      CREATE POLICY %1$s_role_delete ON public.%1$I FOR DELETE
        USING ((tenant_id = public.get_user_tenant_id() AND public.user_has_role(%2$s)) OR public.is_platform_admin());
    $f$, t, fin);
  END LOOP;
END
$mig$;

-- Children's medical records: clinical + leadership roles only.
DO $mig$
DECLARE
  med text := $$ARRAY['owner','school_owner','org_admin','admin','school_admin','principal','deputy_principal','nurse','matron','counselor']$$;
  p text;
BEGIN
  FOR p IN SELECT policyname FROM pg_policies WHERE schemaname='public' AND tablename='student_medical_records' LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.student_medical_records', p);
  END LOOP;
  EXECUTE format($f$
    CREATE POLICY student_medical_records_role_select ON public.student_medical_records FOR SELECT
      USING ((tenant_id = public.get_user_tenant_id() AND public.user_has_role(%1$s)) OR public.is_platform_admin());
    CREATE POLICY student_medical_records_role_insert ON public.student_medical_records FOR INSERT
      WITH CHECK ((tenant_id = public.get_user_tenant_id() AND public.user_has_role(%1$s)) OR public.is_platform_admin());
    CREATE POLICY student_medical_records_role_update ON public.student_medical_records FOR UPDATE
      USING ((tenant_id = public.get_user_tenant_id() AND public.user_has_role(%1$s)) OR public.is_platform_admin())
      WITH CHECK ((tenant_id = public.get_user_tenant_id() AND public.user_has_role(%1$s)) OR public.is_platform_admin());
    CREATE POLICY student_medical_records_role_delete ON public.student_medical_records FOR DELETE
      USING ((tenant_id = public.get_user_tenant_id() AND public.user_has_role(%1$s)) OR public.is_platform_admin());
  $f$, med);
END
$mig$;
