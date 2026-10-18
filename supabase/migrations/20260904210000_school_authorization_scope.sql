-- INV-TENANCY-009 / ADR-006
-- One operational school is one authorization/domain leaf. A group root is an
-- administrative container and may never be used as a school's scope.

BEGIN;

CREATE UNIQUE INDEX IF NOT EXISTS idx_organizations_tenant_org_identity
  ON public.organizations (tenant_id, id);

-- Refuse ambiguous history. Splitting a shared scope would require deciding
-- which existing students, staff, finance, grades and audit history belong to
-- which school; a migration cannot safely invent that mapping.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.schools WHERE organization_id IS NULL
  ) THEN
    RAISE EXCEPTION
      'school-scope admission failed: a school has no organization mapping';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.schools school
    JOIN public.organizations organization
      ON organization.id = school.organization_id
    WHERE organization.tenant_id <> school.tenant_id
  ) THEN
    RAISE EXCEPTION
      'school-scope admission failed: a school references another tenant';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.schools school
    JOIN public.organizations organization
      ON organization.id = school.organization_id
    WHERE organization.type = 'group'
  ) THEN
    RAISE EXCEPTION
      'school-scope admission failed: a school is attached to a group root';
  END IF;

  IF EXISTS (
    SELECT organization_id
    FROM public.schools
    GROUP BY organization_id
    HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION
      'school-scope admission failed: several schools share one organization';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.organizations child
    LEFT JOIN public.organizations parent
      ON parent.id = child.parent_organization_id
    WHERE (child.type = 'group' AND child.parent_organization_id IS NOT NULL)
       OR (
         child.parent_organization_id IS NOT NULL
         AND (
           child.type <> 'school'
           OR parent.id IS NULL
           OR parent.tenant_id <> child.tenant_id
           OR parent.type <> 'group'
           OR parent.parent_organization_id IS NOT NULL
         )
       )
  ) THEN
    RAISE EXCEPTION
      'school-scope admission failed: organization hierarchy is ambiguous';
  END IF;
END;
$$;

-- The retired group Edge path created leaf organizations without the
-- operational profiles consumed by owner workflows. Standalone signup also
-- historically created only the organization. These are unambiguous 1:1
-- repairs because no school already names the leaf.
INSERT INTO public.schools (
  tenant_id,
  organization_id,
  name,
  type,
  level,
  address,
  city,
  country,
  phone,
  email,
  is_active
)
SELECT
  organization.tenant_id,
  organization.id,
  organization.name,
  COALESCE(
    NULLIF(organization.settings ->> 'institution_level', ''),
    NULLIF(organization.type, 'school'),
    'k12'
  ),
  NULLIF(organization.settings ->> 'institution_level', ''),
  COALESCE(
    organization.address,
    NULLIF(organization.settings ->> 'region', '')
  ),
  COALESCE(
    organization.city,
    NULLIF(organization.settings ->> 'region', '')
  ),
  NULLIF(organization.settings ->> 'country_code', ''),
  organization.phone,
  organization.email,
  COALESCE(organization.is_active, true)
FROM public.organizations organization
WHERE organization.type <> 'group'
  AND NOT EXISTS (
    SELECT 1
    FROM public.schools school
    WHERE school.organization_id = organization.id
  );

ALTER TABLE public.schools
  ALTER COLUMN organization_id SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS schools_organization_id_leaf_key
  ON public.schools (organization_id);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'schools_tenant_organization_id_fkey'
      AND conrelid = 'public.schools'::regclass
  ) THEN
    ALTER TABLE public.schools
      ADD CONSTRAINT schools_tenant_organization_id_fkey
      FOREIGN KEY (tenant_id, organization_id)
      REFERENCES public.organizations (tenant_id, id)
      ON DELETE CASCADE
      NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'organizations_tenant_parent_id_fkey'
      AND conrelid = 'public.organizations'::regclass
  ) THEN
    ALTER TABLE public.organizations
      ADD CONSTRAINT organizations_tenant_parent_id_fkey
      FOREIGN KEY (tenant_id, parent_organization_id)
      REFERENCES public.organizations (tenant_id, id)
      NOT VALID;
  END IF;
END;
$$;

ALTER TABLE public.schools
  VALIDATE CONSTRAINT schools_tenant_organization_id_fkey;
ALTER TABLE public.organizations
  VALIDATE CONSTRAINT organizations_tenant_parent_id_fkey;

CREATE OR REPLACE FUNCTION public.assert_school_authorization_leaf()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  leaf public.organizations%ROWTYPE;
  parent public.organizations%ROWTYPE;
BEGIN
  SELECT * INTO leaf
  FROM public.organizations
  WHERE id = NEW.organization_id
    AND tenant_id = NEW.tenant_id
  FOR KEY SHARE;

  IF NOT FOUND OR leaf.type = 'group' THEN
    RAISE EXCEPTION 'school must reference a same-tenant non-group leaf'
      USING ERRCODE = '23514';
  END IF;

  IF leaf.parent_organization_id IS NOT NULL THEN
    SELECT * INTO parent
    FROM public.organizations
    WHERE id = leaf.parent_organization_id
      AND tenant_id = leaf.tenant_id
      AND type = 'group'
      AND parent_organization_id IS NULL
    FOR KEY SHARE;
    IF NOT FOUND OR leaf.type <> 'school' THEN
      RAISE EXCEPTION 'group school must be a direct type=school leaf'
        USING ERRCODE = '23514';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.assert_organization_school_pair()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  candidate_id uuid;
  candidate public.organizations%ROWTYPE;
  parent public.organizations%ROWTYPE;
  profile_count integer;
BEGIN
  FOR candidate_id IN
    SELECT DISTINCT candidate_values.id_text::uuid
    FROM unnest(ARRAY[
      CASE WHEN TG_OP <> 'DELETE' THEN
        CASE WHEN TG_TABLE_NAME = 'schools'
          THEN to_jsonb(NEW) ->> 'organization_id'
          ELSE to_jsonb(NEW) ->> 'id'
        END
      END,
      CASE WHEN TG_OP <> 'INSERT' THEN
        CASE WHEN TG_TABLE_NAME = 'schools'
          THEN to_jsonb(OLD) ->> 'organization_id'
          ELSE to_jsonb(OLD) ->> 'id'
        END
      END
    ]) AS candidate_values(id_text)
    WHERE candidate_values.id_text IS NOT NULL
  LOOP
    SELECT * INTO candidate
    FROM public.organizations
    WHERE id = candidate_id;
    IF NOT FOUND THEN
      CONTINUE;
    END IF;

    SELECT count(*) INTO profile_count
    FROM public.schools
    WHERE organization_id = candidate.id;

    IF candidate.type = 'group' THEN
      IF candidate.parent_organization_id IS NOT NULL OR profile_count <> 0 THEN
        RAISE EXCEPTION 'group organization cannot be a school or a child'
          USING ERRCODE = '23514';
      END IF;
      CONTINUE;
    END IF;

    IF candidate.parent_organization_id IS NOT NULL THEN
      SELECT * INTO parent
      FROM public.organizations
      WHERE id = candidate.parent_organization_id
        AND tenant_id = candidate.tenant_id
        AND type = 'group'
        AND parent_organization_id IS NULL;
      IF NOT FOUND OR candidate.type <> 'school' THEN
        RAISE EXCEPTION 'school leaf has an invalid group parent'
          USING ERRCODE = '23514';
      END IF;
    END IF;

    IF profile_count <> 1 THEN
      RAISE EXCEPTION 'non-group organization must have exactly one school profile'
        USING ERRCODE = '23514';
    END IF;
  END LOOP;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS enforce_school_authorization_leaf
  ON public.schools;
CREATE TRIGGER enforce_school_authorization_leaf
BEFORE INSERT OR UPDATE OF tenant_id, organization_id
ON public.schools
FOR EACH ROW EXECUTE FUNCTION public.assert_school_authorization_leaf();

DROP TRIGGER IF EXISTS enforce_organization_school_pair
  ON public.organizations;
CREATE CONSTRAINT TRIGGER enforce_organization_school_pair
AFTER INSERT OR UPDATE OR DELETE ON public.organizations
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION public.assert_organization_school_pair();

DROP TRIGGER IF EXISTS enforce_school_organization_pair
  ON public.schools;
CREATE CONSTRAINT TRIGGER enforce_school_organization_pair
AFTER INSERT OR UPDATE OR DELETE ON public.schools
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION public.assert_organization_school_pair();

REVOKE ALL ON FUNCTION public.assert_school_authorization_leaf() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.assert_organization_school_pair() FROM PUBLIC;

-- Future standalone signup must create the pair inside the same RPC transaction
-- so the deferred topology assertion can never observe an orphan leaf.
CREATE OR REPLACE FUNCTION public.initialize_tenant_for_signup(
  p_user_id uuid,
  p_school_name text,
  p_country_code text,
  p_currency text,
  p_school_type text,
  p_full_name text,
  p_email text
)
RETURNS TABLE(tenant_id uuid, organization_id uuid, message text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_tenant_id uuid;
  v_org_id uuid;
  v_slug text;
BEGIN
  IF p_user_id != auth.uid() THEN
    RAISE EXCEPTION 'Cannot create tenant for another user';
  END IF;
  IF p_user_id IS NULL THEN
    RETURN QUERY SELECT NULL::uuid, NULL::uuid, 'User ID is required'::text;
    RETURN;
  END IF;

  v_slug := lower(regexp_replace(p_school_name, '[^a-zA-Z0-9]', '-', 'g'));
  v_slug := v_slug || '-' || substr(gen_random_uuid()::text, 1, 8);

  INSERT INTO public.tenants (
    name, type, slug, country_code, currency, status, timezone
  ) VALUES (
    p_school_name, 'school', v_slug, p_country_code, p_currency,
    'active', 'Africa/Nairobi'
  ) RETURNING id INTO v_tenant_id;

  INSERT INTO public.organizations (tenant_id, name, type, is_active)
  VALUES (
    v_tenant_id, p_school_name, COALESCE(p_school_type, 'secondary'), true
  ) RETURNING id INTO v_org_id;

  INSERT INTO public.schools (
    tenant_id, organization_id, name, type, country, is_active
  ) VALUES (
    v_tenant_id, v_org_id, p_school_name,
    COALESCE(p_school_type, 'secondary'), p_country_code, true
  );

  INSERT INTO public.profiles (id, tenant_id, full_name, email)
  VALUES (p_user_id, v_tenant_id, p_full_name, p_email)
  ON CONFLICT (id) DO UPDATE SET
    tenant_id = EXCLUDED.tenant_id,
    full_name = COALESCE(EXCLUDED.full_name, public.profiles.full_name),
    email = COALESCE(EXCLUDED.email, public.profiles.email);

  BEGIN
    INSERT INTO public.user_roles (user_id, tenant_id, role)
    VALUES (p_user_id, v_tenant_id, 'admin');
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;

  RETURN QUERY SELECT v_tenant_id, v_org_id, 'Success'::text;
END;
$$;

REVOKE ALL ON FUNCTION public.initialize_tenant_for_signup(
  uuid, text, text, text, text, text, text
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.initialize_tenant_for_signup(
  uuid, text, text, text, text, text, text
) TO service_role;

COMMIT;
