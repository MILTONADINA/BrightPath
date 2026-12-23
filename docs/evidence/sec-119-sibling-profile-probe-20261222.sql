-- SEC-119 fixture-only probe for the sibling-school setup. Run only in the
-- disposable bp_job_sec119_* database after the custody-holder integration spec.
-- The organization and its required school profile must commit together.
BEGIN;
DO $probe$
DECLARE
  tenant uuid;
  sibling uuid := gen_random_uuid();
BEGIN
  SELECT id INTO STRICT tenant
    FROM public.tenants
    WHERE name = 'Synthetic fence proof'
    ORDER BY id LIMIT 1;
  INSERT INTO public.organizations (id, tenant_id, name, type, is_active)
    VALUES (sibling, tenant, 'Synthetic sibling school', 'school', true);
  INSERT INTO public.schools (tenant_id, organization_id, name)
    VALUES (tenant, sibling, 'Synthetic sibling school');
  IF (SELECT count(*) FROM public.schools
      WHERE tenant_id = tenant AND organization_id = sibling) <> 1 THEN
    RAISE EXCEPTION 'Sibling school must have exactly one scoped profile';
  END IF;
  SET CONSTRAINTS ALL IMMEDIATE;
END
$probe$;
COMMIT;
SELECT 'SEC119_SIBLING_PROFILE_PROBE organization_and_school_commit=true constraints=immediate' AS result;
