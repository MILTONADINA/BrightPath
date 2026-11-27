ALTER TABLE public.principal_transfer_requests
  ADD COLUMN IF NOT EXISTS school_id uuid REFERENCES public.schools(id);

-- Legacy requests did not identify a school. Backfill only when the source
-- principal maps to exactly one school; ambiguous rows remain quarantined and
-- the activation helper fails closed instead of moving an arbitrary school.
WITH matches AS (
  SELECT ptr.id, MIN(s.id::text)::uuid AS school_id
    FROM public.principal_transfer_requests ptr
    JOIN public.staff st
      ON st.tenant_id = ptr.tenant_id
     AND st.user_id = ptr.from_principal_id
    JOIN public.schools s
      ON s.tenant_id = ptr.tenant_id
     AND s.principal_id = COALESCE(st.profile_id, st.user_id)
   WHERE ptr.school_id IS NULL
   GROUP BY ptr.id
  HAVING COUNT(DISTINCT s.id) = 1
)
UPDATE public.principal_transfer_requests ptr
   SET school_id = matches.school_id
  FROM matches
 WHERE ptr.id = matches.id;

-- Repair the stale school pointer for unambiguous approvals made before this
-- migration, but only while the school still names the recorded source.
UPDATE public.schools s
   SET principal_id = COALESCE(target_staff.profile_id, target_staff.user_id),
       updated_at = NOW()
  FROM public.principal_transfer_requests ptr
  JOIN public.staff source_staff
    ON source_staff.tenant_id = ptr.tenant_id
   AND source_staff.user_id = ptr.from_principal_id
  JOIN public.staff target_staff
    ON target_staff.tenant_id = ptr.tenant_id
   AND target_staff.user_id = ptr.to_principal_id
 WHERE ptr.status = 'approved'
   AND ptr.school_id = s.id
   AND s.tenant_id = ptr.tenant_id
   AND s.principal_id = COALESCE(source_staff.profile_id, source_staff.user_id);

CREATE INDEX IF NOT EXISTS idx_principal_transfer_requests_school
  ON public.principal_transfer_requests (tenant_id, school_id);
