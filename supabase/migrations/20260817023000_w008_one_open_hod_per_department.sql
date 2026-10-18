-- Prefer the assignment matching the department pointer, then the newest row,
-- and close any other open permanent assignments before adding the invariant.
WITH ranked AS (
  SELECT ha.id,
         row_number() OVER (
           PARTITION BY ha.tenant_id, ha.department_id
           ORDER BY
             (s.id = d.head_of_department_id) DESC,
             ha.start_date DESC,
             ha.created_at DESC NULLS LAST,
             ha.id
         ) AS rn
  FROM public.hod_assignments ha
  JOIN public.departments d
    ON d.id = ha.department_id AND d.tenant_id = ha.tenant_id
  LEFT JOIN public.staff s
    ON s.user_id = ha.user_id AND s.tenant_id = ha.tenant_id
  WHERE ha.end_date IS NULL AND COALESCE(ha.is_acting, false) = false
)
UPDATE public.hod_assignments ha
SET end_date = CURRENT_DATE - 1,
    updated_at = now()
FROM ranked r
WHERE ha.id = r.id AND r.rn > 1;

CREATE UNIQUE INDEX IF NOT EXISTS uq_hod_assignments_one_open_per_department
  ON public.hod_assignments (tenant_id, department_id)
  WHERE end_date IS NULL AND COALESCE(is_acting, false) = false;
