-- W008: make subject ownership, delegation identity, announcement school
-- ownership, and department recipients explicit instead of overloading
-- category/JSON/tenant.

ALTER TABLE public.subjects
  ADD COLUMN IF NOT EXISTS department_id uuid
  REFERENCES public.departments(id) ON DELETE RESTRICT;

-- Preserve the one legacy convention that was previously treated as a link.
UPDATE public.subjects s
SET department_id = d.id
FROM public.departments d
WHERE s.department_id IS NULL
  AND d.tenant_id = s.tenant_id
  AND lower(d.name) = lower(s.category);

-- Canonical category values cannot identify a department. Backfill a subject
-- only when all of its staff assignments resolve to exactly one department.
WITH candidates AS (
  SELECT ssa.subject_id,
         (array_agg(DISTINCT sd.department_id ORDER BY sd.department_id))[1]
           AS department_id
  FROM public.staff_subject_assignments ssa
  JOIN public.staff_departments sd
    ON sd.staff_id = ssa.staff_id
   AND sd.tenant_id = ssa.tenant_id
   AND sd.left_at IS NULL
  GROUP BY ssa.subject_id
  HAVING count(DISTINCT sd.department_id) = 1
)
UPDATE public.subjects s
SET department_id = c.department_id
FROM candidates c
WHERE s.id = c.subject_id AND s.department_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_subjects_tenant_department
  ON public.subjects (tenant_id, department_id);

ALTER TABLE public.department_delegations
  ADD COLUMN IF NOT EXISTS permission_key varchar(50);

UPDATE public.department_delegations
SET permission_key = CASE
  WHEN jsonb_typeof(permission_scope::jsonb) = 'object'
    THEN permission_scope::jsonb ->> 'permission'
  WHEN jsonb_typeof(permission_scope::jsonb) = 'array'
    THEN CASE permission_scope::jsonb ->> 0
      WHEN 'grades' THEN 'verify_grades'
      ELSE permission_scope::jsonb ->> 0
    END
  ELSE NULL
END
WHERE permission_key IS NULL;

UPDATE public.department_delegations
SET permission_key = 'legacy_' || substr(md5(permission_scope::text), 1, 32)
WHERE permission_key IS NULL OR permission_key = '';

WITH ranked AS (
  SELECT id,
         row_number() OVER (
           PARTITION BY tenant_id, department_id, delegate_id, permission_key
           ORDER BY created_at NULLS LAST, id
         ) AS rn
  FROM public.department_delegations
  WHERE is_active IS TRUE
)
UPDATE public.department_delegations d
SET is_active = false, end_date = COALESCE(d.end_date, now()), updated_at = now()
FROM ranked r
WHERE d.id = r.id AND r.rn > 1;

ALTER TABLE public.department_delegations
  ALTER COLUMN permission_key SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_active_department_delegation_permission
  ON public.department_delegations
    (tenant_id, department_id, delegate_id, permission_key)
  WHERE is_active IS TRUE;

ALTER TABLE public.announcements
  ADD COLUMN IF NOT EXISTS department_id uuid
  REFERENCES public.departments(id) ON DELETE RESTRICT;

-- Historical NULL rows stay unavailable: authorship/current roles cannot
-- prove which school owned them. New rows are stamped by server-held scope.
ALTER TABLE public.announcements
  ADD COLUMN IF NOT EXISTS organization_id uuid
  REFERENCES public.organizations(id) ON DELETE RESTRICT;

CREATE INDEX IF NOT EXISTS idx_announcements_tenant_department
  ON public.announcements (tenant_id, department_id);

CREATE INDEX IF NOT EXISTS idx_announcements_tenant_organization_created
  ON public.announcements (tenant_id, organization_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.announcement_department_recipients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  announcement_id uuid NOT NULL REFERENCES public.announcements(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT announcement_department_recipient_key
    UNIQUE (announcement_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_announcement_department_recipients_viewer
  ON public.announcement_department_recipients (tenant_id, user_id);

ALTER TABLE public.announcement_department_recipients ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.announcement_department_recipients
  FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.announcement_department_recipients TO service_role;
