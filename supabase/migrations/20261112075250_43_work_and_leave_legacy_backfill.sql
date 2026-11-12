-- BPA-WORK-AND-LEAVE (features/feature-43-work-and-leave.md), feature 43.
-- Backfill step of the expand -> backfill -> contract order ("Import": legacy
-- leave requests and balances migrate to versioned requests and a ledger with
-- LEGACY provenance; O-43-1(a): legacy balances are shown as "not confirmed by
-- policy", never as an entitlement claim).
--
-- * staff_leave_requests -> leave_requests (provenance 'LEGACY'). A legacy row
--   has no signed policy version, so policy_version_id is relaxed to NULL for
--   LEGACY rows only (CHECK below); a NATIVE row still requires one, and the
--   backend refuses to decide a LEGACY row until a policy version exists.
--   Category is the neutral 'LEGACY' (minimum necessary: no health or
--   bereavement category reaches an ordinary manager), the free-text reason
--   and supporting_document_url are NOT copied, and the legacy id is reused as
--   both id and intent_id so a re-run inserts nothing.
-- * staff_leave_balances -> leave_balance_ledger as one LEGACY_OPENING entry
--   (policy_version_id NULL) per (staff, leave type), taken from the latest
--   legacy year, for a positive remaining_days only (the ledger sign CHECK).
--
-- tenant_id is carried from the legacy row and organization_id from the
-- staff row of the SAME tenant. Static, idempotent statements; no privilege is
-- granted and the legacy tables are left in place (contract step is later).
BEGIN;

ALTER TABLE public.leave_requests ALTER COLUMN policy_version_id DROP NOT NULL;
ALTER TABLE public.leave_requests DROP CONSTRAINT IF EXISTS leave_requests_policy_check;
ALTER TABLE public.leave_requests ADD CONSTRAINT leave_requests_policy_check
  CHECK (provenance = 'LEGACY' OR policy_version_id IS NOT NULL);

INSERT INTO public.leave_requests (
  id, tenant_id, organization_id, staff_id, requester_user_id, policy_version_id,
  leave_type_code, category, start_date, end_date, days, reason, state, version,
  provenance, intent_id, request_digest, created_at, updated_at
)
SELECT
  r.id,
  r.tenant_id,
  s.organization_id,
  r.staff_id,
  s.user_id,
  NULL,
  left(upper(regexp_replace(r.leave_type, '[^A-Za-z0-9_]', '_', 'g')), 40),
  'LEGACY',
  r.start_date,
  r.end_date,
  r.total_days,
  NULL,
  CASE lower(coalesce(r.status, 'pending'))
    WHEN 'pending' THEN 'REQUESTED'
    WHEN 'approved' THEN 'APPROVED'
    WHEN 'rejected' THEN 'REJECTED'
    WHEN 'cancelled' THEN 'CANCELLED'
  END,
  1,
  'LEGACY',
  r.id,
  'LEGACY:' || r.id::text,
  r.created_at,
  r.updated_at
FROM public.staff_leave_requests r
JOIN public.staff s ON s.id = r.staff_id AND s.tenant_id = r.tenant_id
WHERE r.total_days > 0
  AND r.end_date >= r.start_date
  AND r.leave_type ~ '^[A-Za-z]'
  AND lower(coalesce(r.status, 'pending')) IN ('pending', 'approved', 'rejected', 'cancelled')
ON CONFLICT DO NOTHING;

INSERT INTO public.leave_balance_ledger (
  tenant_id, organization_id, staff_id, leave_type_code, policy_version_id,
  entry_type, days, intent_id, created_by, created_at
)
SELECT
  b.tenant_id,
  s.organization_id,
  b.staff_id,
  left(upper(regexp_replace(b.leave_type, '[^A-Za-z0-9_]', '_', 'g')), 40),
  NULL,
  'LEGACY_OPENING',
  b.remaining_days,
  b.id,
  NULL,
  coalesce(b.updated_at, b.created_at, now())
FROM (
  SELECT DISTINCT ON (tenant_id, staff_id, lower(leave_type))
    id, tenant_id, staff_id, leave_type, remaining_days, created_at, updated_at
  FROM public.staff_leave_balances
  ORDER BY tenant_id, staff_id, lower(leave_type), year DESC, updated_at DESC NULLS LAST, id
) b
JOIN public.staff s ON s.id = b.staff_id AND s.tenant_id = b.tenant_id
WHERE b.remaining_days > 0
  AND b.leave_type ~ '^[A-Za-z]'
  AND NOT EXISTS (
    SELECT 1 FROM public.leave_balance_ledger l
    WHERE l.tenant_id = b.tenant_id
      AND l.staff_id = b.staff_id
      AND l.entry_type = 'LEGACY_OPENING'
      AND l.leave_type_code = left(upper(regexp_replace(b.leave_type, '[^A-Za-z0-9_]', '_', 'g')), 40)
  )
ON CONFLICT (tenant_id, staff_id, intent_id) DO NOTHING;

COMMIT;
