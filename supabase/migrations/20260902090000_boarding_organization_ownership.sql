-- INV-TENANCY-002/003: boarding operations belong to one organization, not
-- merely to the tenant that contains it. The raw warden tables predated the
-- multi-school model and therefore had no organization key to authorize on.

BEGIN;

ALTER TABLE public.boarding_houses
  ADD COLUMN IF NOT EXISTS organization_id uuid;
ALTER TABLE public.boarding_house_allocations
  ADD COLUMN IF NOT EXISTS organization_id uuid;
ALTER TABLE public.hostel_attendance
  ADD COLUMN IF NOT EXISTS organization_id uuid;

-- The canonical baseline already has these nullable columns. The later
-- idempotent catering-table migration does not, because its CREATE TABLE IF
-- NOT EXISTS is skipped on baseline databases; keep the cutover safe for both
-- shapes. NULL remains deliberate tenant-wide catering content.
ALTER TABLE public.meal_plans
  ADD COLUMN IF NOT EXISTS organization_id uuid;
ALTER TABLE public.kitchen_inventory
  ADD COLUMN IF NOT EXISTS organization_id uuid;
ALTER TABLE public.food_orders
  ADD COLUMN IF NOT EXISTS organization_id uuid;

-- A student is the canonical owner of historical allocation/attendance rows.
UPDATE public.boarding_house_allocations AS allocation
SET organization_id = student.organization_id
FROM public.students AS student
WHERE allocation.organization_id IS NULL
  AND student.id = allocation.student_id
  AND student.tenant_id = allocation.tenant_id;

UPDATE public.hostel_attendance AS attendance
SET organization_id = student.organization_id
FROM public.students AS student
WHERE attendance.organization_id IS NULL
  AND student.id = attendance.student_id
  AND student.tenant_id = attendance.tenant_id;

-- Prefer the configured warden/house parent when it unambiguously names a
-- school. The canonical baseline created `warden_id`; the later idempotent
-- warden migration declared `house_parent_id`, but CREATE TABLE IF NOT EXISTS
-- cannot add that column to baseline databases. Support both live shapes
-- without parsing a reference to a column that may not exist.
DO $boarding_house_owner$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'boarding_houses'
      AND column_name = 'house_parent_id'
  ) THEN
    EXECUTE $sql$
      UPDATE public.boarding_houses AS house
      SET organization_id = staff.organization_id
      FROM public.staff AS staff
      WHERE house.organization_id IS NULL
        AND staff.id = house.house_parent_id
        AND staff.tenant_id = house.tenant_id
        AND staff.deleted_at IS NULL
    $sql$;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'boarding_houses'
      AND column_name = 'warden_id'
  ) THEN
    EXECUTE $sql$
      UPDATE public.boarding_houses AS house
      SET organization_id = staff.organization_id
      FROM public.staff AS staff
      WHERE house.organization_id IS NULL
        AND staff.id = house.warden_id
        AND staff.tenant_id = house.tenant_id
        AND staff.deleted_at IS NULL
    $sql$;
  END IF;
END;
$boarding_house_owner$;

-- Otherwise infer a house only when every historical allocation agrees.
WITH house_owners AS (
  SELECT allocation.tenant_id, allocation.boarding_house_id,
         min(allocation.organization_id::text)::uuid AS organization_id
  FROM public.boarding_house_allocations AS allocation
  WHERE allocation.organization_id IS NOT NULL
  GROUP BY allocation.tenant_id, allocation.boarding_house_id
  HAVING count(DISTINCT allocation.organization_id) = 1
)
UPDATE public.boarding_houses AS house
SET organization_id = owner.organization_id
FROM house_owners AS owner
WHERE house.organization_id IS NULL
  AND owner.tenant_id = house.tenant_id
  AND owner.boarding_house_id = house.id;

-- Legacy single-school tenants are unambiguous even when a house is empty.
WITH single_school_tenants AS (
  SELECT tenant_id, min(id::text)::uuid AS organization_id
  FROM public.organizations
  GROUP BY tenant_id
  HAVING count(*) = 1
)
UPDATE public.boarding_houses AS house
SET organization_id = school.organization_id
FROM single_school_tenants AS school
WHERE house.organization_id IS NULL
  AND school.tenant_id = house.tenant_id;

-- Never invent an owner for an empty/mixed multi-school house. An owner must
-- map those rows explicitly before the migration can safely complete.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.boarding_houses WHERE organization_id IS NULL
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '23502',
      MESSAGE = 'boarding house organization ownership is ambiguous',
      HINT = 'Set boarding_houses.organization_id for unresolved multi-school rows, then retry.';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM public.boarding_house_allocations AS allocation
    JOIN public.boarding_houses AS house
      ON house.id = allocation.boarding_house_id
    JOIN public.students AS student ON student.id = allocation.student_id
    WHERE allocation.organization_id IS NULL
       OR allocation.tenant_id <> house.tenant_id
       OR allocation.tenant_id <> student.tenant_id
       OR allocation.organization_id <> house.organization_id
       OR allocation.organization_id <> student.organization_id
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '23514',
      MESSAGE = 'boarding allocation organization ownership is inconsistent';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM public.hostel_attendance AS attendance
    JOIN public.students AS student ON student.id = attendance.student_id
    WHERE attendance.organization_id IS NULL
       OR attendance.tenant_id <> student.tenant_id
       OR attendance.organization_id <> student.organization_id
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '23514',
      MESSAGE = 'hostel attendance organization ownership is inconsistent';
  END IF;
END;
$$;

-- Expand/contract compatibility: the previous application writes allocations
-- and attendance without organization_id. Keep the columns nullable until a
-- later contract migration, but make every NEW legacy write scoped now. These
-- BEFORE triggers derive the canonical owner and reject ambiguity/mismatch, so
-- migration-first and application-first deploy orders both fail closed without
-- leaving an unscoped row.
CREATE OR REPLACE FUNCTION public.set_boarding_house_organization()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  staff_id uuid;
  resolved_organization_id uuid;
  school_count integer;
BEGIN
  staff_id := COALESCE(
    NULLIF(to_jsonb(NEW)->>'house_parent_id', '')::uuid,
    NULLIF(to_jsonb(NEW)->>'warden_id', '')::uuid
  );
  IF NEW.organization_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.organizations organization
      WHERE organization.id = NEW.organization_id
        AND organization.tenant_id = NEW.tenant_id
    ) THEN
      RAISE EXCEPTION USING ERRCODE = '23503',
        MESSAGE = 'boarding house organization does not belong to tenant';
    END IF;
    IF staff_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.staff staff
      WHERE staff.id = staff_id
        AND staff.tenant_id = NEW.tenant_id
        AND staff.organization_id = NEW.organization_id
        AND staff.deleted_at IS NULL
    ) THEN
      RAISE EXCEPTION USING ERRCODE = '23514',
        MESSAGE = 'boarding house staff and organization are inconsistent';
    END IF;
    RETURN NEW;
  END IF;
  IF staff_id IS NOT NULL THEN
    SELECT staff.organization_id INTO resolved_organization_id
    FROM public.staff staff
    WHERE staff.id = staff_id
      AND staff.tenant_id = NEW.tenant_id
      AND staff.deleted_at IS NULL;
    IF resolved_organization_id IS NULL THEN
      RAISE EXCEPTION USING ERRCODE = '23503',
        MESSAGE = 'boarding house staff owner does not belong to tenant';
    END IF;
  ELSE
    SELECT min(organization.id::text)::uuid, count(*)
      INTO resolved_organization_id, school_count
    FROM public.organizations organization
    WHERE organization.tenant_id = NEW.tenant_id;
    IF school_count <> 1 THEN
      resolved_organization_id := NULL;
    END IF;
  END IF;

  IF resolved_organization_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '23514',
      MESSAGE = 'boarding house organization ownership is ambiguous';
  END IF;
  NEW.organization_id := resolved_organization_id;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.set_boarding_allocation_organization()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  student_organization_id uuid;
  house_organization_id uuid;
BEGIN
  SELECT student.organization_id INTO student_organization_id
  FROM public.students student
  WHERE student.id = NEW.student_id
    AND student.tenant_id = NEW.tenant_id
    AND student.deleted_at IS NULL
  FOR UPDATE;
  SELECT house.organization_id INTO house_organization_id
  FROM public.boarding_houses house
  WHERE house.id = NEW.boarding_house_id AND house.tenant_id = NEW.tenant_id;

  IF student_organization_id IS NULL OR house_organization_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '23503',
      MESSAGE = 'boarding allocation owner does not belong to tenant';
  END IF;
  IF student_organization_id <> house_organization_id OR
     (NEW.organization_id IS NOT NULL AND
      NEW.organization_id <> student_organization_id) THEN
    RAISE EXCEPTION USING ERRCODE = '23514',
      MESSAGE = 'boarding allocation organization ownership is inconsistent';
  END IF;
  NEW.organization_id := student_organization_id;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.set_hostel_attendance_organization()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  student_organization_id uuid;
BEGIN
  SELECT student.organization_id INTO student_organization_id
  FROM public.students student
  WHERE student.id = NEW.student_id
    AND student.tenant_id = NEW.tenant_id
    AND student.deleted_at IS NULL
  FOR UPDATE;
  IF student_organization_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '23503',
      MESSAGE = 'hostel attendance student does not belong to tenant';
  END IF;
  IF NEW.organization_id IS NOT NULL AND
     NEW.organization_id <> student_organization_id THEN
    RAISE EXCEPTION USING ERRCODE = '23514',
      MESSAGE = 'hostel attendance organization ownership is inconsistent';
  END IF;
  NEW.organization_id := student_organization_id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS set_boarding_house_organization
  ON public.boarding_houses;
CREATE TRIGGER set_boarding_house_organization
BEFORE INSERT OR UPDATE ON public.boarding_houses
FOR EACH ROW EXECUTE FUNCTION public.set_boarding_house_organization();

DROP TRIGGER IF EXISTS set_boarding_allocation_organization
  ON public.boarding_house_allocations;
CREATE TRIGGER set_boarding_allocation_organization
BEFORE INSERT OR UPDATE OF tenant_id, organization_id, student_id,
  boarding_house_id ON public.boarding_house_allocations
FOR EACH ROW EXECUTE FUNCTION public.set_boarding_allocation_organization();

DROP TRIGGER IF EXISTS set_hostel_attendance_organization
  ON public.hostel_attendance;
CREATE TRIGGER set_hostel_attendance_organization
BEFORE INSERT OR UPDATE OF tenant_id, organization_id, student_id
  ON public.hostel_attendance
FOR EACH ROW EXECUTE FUNCTION public.set_hostel_attendance_organization();

REVOKE ALL ON FUNCTION public.set_boarding_house_organization() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.set_boarding_allocation_organization() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.set_hostel_attendance_organization() FROM PUBLIC;

CREATE UNIQUE INDEX IF NOT EXISTS idx_organizations_tenant_org_identity
  ON public.organizations (tenant_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_students_tenant_org_identity
  ON public.students (tenant_id, organization_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_boarding_houses_tenant_org_identity
  ON public.boarding_houses (tenant_id, organization_id, id);

-- Keep meal_plans as the legacy/global store. The deployed application names
-- its tenant/date/type index explicitly in ON CONFLICT; dropping that index
-- before every old instance drains would turn ordinary writes into SQLSTATE
-- 42P10. School overrides therefore live in an isomorphic child table. New
-- code unions both stores, while old code can continue writing global defaults
-- throughout a migration-first rollout.
CREATE TABLE IF NOT EXISTS public.meal_plan_school_overrides (
  LIKE public.meal_plans
    INCLUDING DEFAULTS
    INCLUDING GENERATED
    INCLUDING IDENTITY
);

-- Preserve stable row ids if an earlier application-first deployment managed
-- to create school-owned meal_plans before this migration was applied.
INSERT INTO public.meal_plan_school_overrides
SELECT meal.* FROM public.meal_plans meal
WHERE meal.organization_id IS NOT NULL
ON CONFLICT DO NOTHING;
DELETE FROM public.meal_plans WHERE organization_id IS NOT NULL;

ALTER TABLE public.meal_plan_school_overrides
  ALTER COLUMN organization_id SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'meal_plan_school_overrides_pkey'
      AND conrelid = 'public.meal_plan_school_overrides'::regclass
  ) THEN
    ALTER TABLE public.meal_plan_school_overrides
      ADD CONSTRAINT meal_plan_school_overrides_pkey PRIMARY KEY (id);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'meal_plans_global_only'
      AND conrelid = 'public.meal_plans'::regclass
  ) THEN
    ALTER TABLE public.meal_plans
      ADD CONSTRAINT meal_plans_global_only
      CHECK (organization_id IS NULL);
  END IF;
END;
$$;

-- Retain/restore the exact legacy conflict target; the override key is scoped
-- by school. Both use physical database arbitration for retries.
DROP INDEX IF EXISTS public.meal_plans_org_date_meal_type_key;
DROP INDEX IF EXISTS public.meal_plans_global_date_meal_type_key;
CREATE UNIQUE INDEX IF NOT EXISTS meal_plans_tenant_id_date_meal_type_key
  ON public.meal_plans (tenant_id, date, meal_type);
CREATE UNIQUE INDEX IF NOT EXISTS meal_plan_school_overrides_natural_key
  ON public.meal_plan_school_overrides
    (tenant_id, organization_id, date, meal_type);

CREATE INDEX IF NOT EXISTS idx_meal_plan_school_overrides_tenant_org_date
  ON public.meal_plan_school_overrides
    (tenant_id, organization_id, date DESC);

ALTER TABLE public.meal_plan_school_overrides ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS meal_plan_school_overrides_tenant_isolation
  ON public.meal_plan_school_overrides;
CREATE POLICY meal_plan_school_overrides_tenant_isolation
  ON public.meal_plan_school_overrides
  FOR ALL
  USING (
    tenant_id = public.get_user_tenant_id() OR public.is_platform_admin()
  )
  WITH CHECK (
    tenant_id = public.get_user_tenant_id() OR public.is_platform_admin()
  );
REVOKE ALL ON TABLE public.meal_plan_school_overrides
  FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.meal_plan_school_overrides TO service_role;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'boarding_houses_tenant_org_fkey'
      AND conrelid = 'public.boarding_houses'::regclass
  ) THEN
    ALTER TABLE public.boarding_houses
      ADD CONSTRAINT boarding_houses_tenant_org_fkey
      FOREIGN KEY (tenant_id, organization_id)
      REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'boarding_allocations_tenant_org_student_fkey'
      AND conrelid = 'public.boarding_house_allocations'::regclass
  ) THEN
    ALTER TABLE public.boarding_house_allocations
      ADD CONSTRAINT boarding_allocations_tenant_org_student_fkey
      FOREIGN KEY (tenant_id, organization_id, student_id)
      REFERENCES public.students (tenant_id, organization_id, id)
      ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'boarding_allocations_tenant_org_house_fkey'
      AND conrelid = 'public.boarding_house_allocations'::regclass
  ) THEN
    ALTER TABLE public.boarding_house_allocations
      ADD CONSTRAINT boarding_allocations_tenant_org_house_fkey
      FOREIGN KEY (tenant_id, organization_id, boarding_house_id)
      REFERENCES public.boarding_houses (tenant_id, organization_id, id)
      ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'hostel_attendance_tenant_org_student_fkey'
      AND conrelid = 'public.hostel_attendance'::regclass
  ) THEN
    ALTER TABLE public.hostel_attendance
      ADD CONSTRAINT hostel_attendance_tenant_org_student_fkey
      FOREIGN KEY (tenant_id, organization_id, student_id)
      REFERENCES public.students (tenant_id, organization_id, id)
      ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'meal_plans_tenant_org_fkey'
      AND conrelid = 'public.meal_plans'::regclass
  ) THEN
    ALTER TABLE public.meal_plans
      ADD CONSTRAINT meal_plans_tenant_org_fkey
      FOREIGN KEY (tenant_id, organization_id)
      REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'meal_plan_school_overrides_tenant_fkey'
      AND conrelid = 'public.meal_plan_school_overrides'::regclass
  ) THEN
    ALTER TABLE public.meal_plan_school_overrides
      ADD CONSTRAINT meal_plan_school_overrides_tenant_fkey
      FOREIGN KEY (tenant_id) REFERENCES public.tenants (id)
      ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'meal_plan_school_overrides_tenant_org_fkey'
      AND conrelid = 'public.meal_plan_school_overrides'::regclass
  ) THEN
    ALTER TABLE public.meal_plan_school_overrides
      ADD CONSTRAINT meal_plan_school_overrides_tenant_org_fkey
      FOREIGN KEY (tenant_id, organization_id)
      REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE;
  END IF;
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'meal_plan_school_overrides'
      AND column_name = 'created_by'
  ) AND to_regclass('public.users') IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'meal_plan_school_overrides_created_by_fkey'
      AND conrelid = 'public.meal_plan_school_overrides'::regclass
  ) THEN
    ALTER TABLE public.meal_plan_school_overrides
      ADD CONSTRAINT meal_plan_school_overrides_created_by_fkey
      FOREIGN KEY (created_by) REFERENCES public.users (id)
      ON DELETE SET NULL;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'kitchen_inventory_tenant_org_fkey'
      AND conrelid = 'public.kitchen_inventory'::regclass
  ) THEN
    ALTER TABLE public.kitchen_inventory
      ADD CONSTRAINT kitchen_inventory_tenant_org_fkey
      FOREIGN KEY (tenant_id, organization_id)
      REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'food_orders_tenant_org_fkey'
      AND conrelid = 'public.food_orders'::regclass
  ) THEN
    ALTER TABLE public.food_orders
      ADD CONSTRAINT food_orders_tenant_org_fkey
      FOREIGN KEY (tenant_id, organization_id)
      REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE;
  END IF;
END;
$$;

CREATE INDEX IF NOT EXISTS idx_boarding_houses_tenant_org
  ON public.boarding_houses (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS idx_boarding_allocations_tenant_org_status
  ON public.boarding_house_allocations (tenant_id, organization_id, status);
CREATE INDEX IF NOT EXISTS idx_hostel_attendance_tenant_org_date
  ON public.hostel_attendance (tenant_id, organization_id, date DESC);
CREATE INDEX IF NOT EXISTS idx_meal_plans_tenant_org_date
  ON public.meal_plans (tenant_id, organization_id, date DESC);
CREATE INDEX IF NOT EXISTS idx_kitchen_inventory_tenant_org
  ON public.kitchen_inventory (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS idx_food_orders_tenant_org_status
  ON public.food_orders (tenant_id, organization_id, status);

COMMIT;
