// P7 journey fixtures for the local staging seed (see seed/e2e-principals-p7.sql): non-secret ids only. This module
// creates no principal and no credential; it names the fixture keys and the read-only query that exports them to
// the git-ignored e2e-fixtures.local.env, exactly as seed/e2e-principals.mjs does for list A.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * The school operations keys apps/portal/e2e/full-school-ops-b-gate.ts reads (OPS_B_FIXTURE_KEYS). Each is a name,
 * id or number of seed/e2e-principals-p7.sql kinds 40-44 in the synthetic school; none is a credential.
 */
export const P7_OPS_B_FIXTURE_KEYS = [
  'E2E_CONDUCT_INCIDENT_ID',
  'E2E_CONDUCT_ALLEGATION_ID',
  'E2E_CONDUCT_HEARING_ID',
  'E2E_LIBRARY_COPY_IDENTIFIER',
  'E2E_LIBRARY_BORROWER_ID',
  'E2E_LIBRARY_TITLE',
  'E2E_TRANSPORT_DRAFT_ROUTE_NAME',
  'E2E_TRANSPORT_TRIP_PURPOSE',
  'E2E_TRANSPORT_LEARNER_ADMISSION',
  'E2E_TRANSPORT_NOCONSENT_ADMISSION',
  'E2E_ASSET_NAME',
  'E2E_ASSET_RECIPIENT_NAME',
  'E2E_STOCK_ITEM_ID',
  'E2E_STOCK_COUNTED_QUANTITY',
];

/** The keys seed/e2e-principals.mjs merges into its FIXTURE_KEYS (and apps/portal/e2e/list-a-fixtures.ts reads). */
export const P7_FIXTURE_KEYS = [
  'E2E_ADMISSIONS_APPLICATION_ID',
  'E2E_REPORT_CARD_LEARNER_ID',
  'E2E_REPORT_CARD_TERM_ID',
  'E2E_BOARDING_DORMITORY_ID',
  'E2E_COMM_MESSAGE_ID',
  // list-a-people.ts single learner onboarding (BP-LEARNER-ONBOARD-001): the kind 45 class.
  'E2E_ONBOARD_COHORT',
  ...P7_OPS_B_FIXTURE_KEYS,
];

/** Idempotent writer SQL (fixed ids, ON CONFLICT DO NOTHING); no psql variable, so it needs no stdin secret. */
export const readP7Sql = (seedDir) => readFileSync(join(seedDir, 'e2e-principals-p7.sql'), 'utf8');

/**
 * Read-only export query. The report-card learner is seed.sh's first learner of leaf school A (kind 7, n = 1) and
 * the term is its current term (kind 18, n = 1); both are checked to exist under the tenant and school.
 *
 * School operations (kinds 40-44): a value is exported only while its row still fits the journey that names it, so
 * a consumed row is reported missing instead of failing on stale state (the convention of FIXTURE_SQL in
 * seed/e2e-principals.mjs): the hearing only while it is not final, has no receipt and its day is today or later;
 * the copy only while it is available with no open loan; the consented learner only while its custody authority is
 * current; the learner without consent only while no authority names it; the asset only while it is available; the
 * counted quantity is the ledger's on-hand minus 3 (so the count opens a variance) while on-hand exceeds 3.
 *
 * Onboarding (kind 45): the class name is exported only while the class is still published AND the school's one
 * published enrolment prerequisite policy names EXISTING_LEARNER_RECORD, the two things the commit needs.
 */
export const P7_FIXTURE_SQL = (tenantId, schoolId) => `
SELECT 'E2E_ADMISSIONS_APPLICATION_ID=' || a.id FROM public.admission_applications a
  WHERE a.id = '5e1f0025-0000-4000-8000-000000000001'::uuid AND a.tenant_id = '${tenantId}'::uuid
    AND a.organization_id = '${schoolId}'::uuid
UNION ALL
SELECT 'E2E_REPORT_CARD_LEARNER_ID=' || st.id FROM public.students st
  WHERE st.id = '5e1f0007-0000-4000-8000-000000000001'::uuid AND st.tenant_id = '${tenantId}'::uuid
    AND st.organization_id = '${schoolId}'::uuid AND st.deleted_at IS NULL
UNION ALL
SELECT 'E2E_REPORT_CARD_TERM_ID=' || t.id FROM public.terms t
  WHERE t.id = '5e1f0012-0000-4000-8000-000000000001'::uuid AND t.tenant_id = '${tenantId}'::uuid
UNION ALL
SELECT 'E2E_BOARDING_DORMITORY_ID=' || d.id FROM public.dormitories d
  WHERE d.id = '5e1f0026-0000-4000-8000-000000000001'::uuid AND d.tenant_id = '${tenantId}'::uuid
    AND d.organization_id = '${schoolId}'::uuid AND d.is_active
UNION ALL
SELECT 'E2E_COMM_MESSAGE_ID=' || m.id FROM public.conversation_messages m
  WHERE m.id = '5e1f0027-0000-4000-8000-000000000002'::uuid AND m.tenant_id = '${tenantId}'::uuid
    AND m.sender_id = '5e1f000d-0000-4000-8000-000000000003'::uuid
UNION ALL
SELECT 'E2E_ONBOARD_COHORT=' || c.name FROM public.academic_cohort_versions c
  WHERE c.id = '5e1f002d-0000-4000-8000-000000000003'::uuid AND c.tenant_id = '${tenantId}'::uuid
    AND c.organization_id = '${schoolId}'::uuid AND c.status = 'published'
    AND EXISTS (SELECT 1 FROM public.enrolment_prerequisite_policy_versions p
                 WHERE p.tenant_id = c.tenant_id AND p.organization_id = c.organization_id AND p.status = 'published'
                   AND p.configuration -> 'prerequisite_kinds' ? 'EXISTING_LEARNER_RECORD')
UNION ALL
SELECT 'E2E_CONDUCT_INCIDENT_ID=' || i.id FROM public.behavior_incidents i
  JOIN public.students st ON st.id = i.student_id AND st.tenant_id = i.tenant_id
  WHERE i.id = '5e1f0028-0000-4000-8000-000000000001'::uuid AND i.tenant_id = '${tenantId}'::uuid
    AND i.deleted_at IS NULL AND st.organization_id = '${schoolId}'::uuid
UNION ALL
SELECT 'E2E_CONDUCT_ALLEGATION_ID=' || a.id FROM public.conduct_allegations a
  WHERE a.id = '5e1f0028-0000-4000-8000-000000000002'::uuid AND a.tenant_id = '${tenantId}'::uuid
    AND a.organization_id = '${schoolId}'::uuid
    AND a.behavior_incident_id = '5e1f0028-0000-4000-8000-000000000001'::uuid
UNION ALL
SELECT 'E2E_CONDUCT_HEARING_ID=' || h.id FROM public.disciplinary_hearings h
  WHERE h.id = '5e1f0028-0000-4000-8000-000000000006'::uuid AND h.tenant_id = '${tenantId}'::uuid
    AND h.incident_id = '5e1f0028-0000-4000-8000-000000000001'::uuid
    -- No hearing_date predicate: e2e-principals-p7.sql writes the hearing once with current_date (ON CONFLICT DO
    -- NOTHING), so "hearing_date >= current_date" dropped the key from the day after the seed on, and the four
    -- conduct hearing journeys went undeclared (staging B, run 5b). They only open the checklist URL and assert the
    -- refusal (full-school-ops-b-conduct.ts), so a past, non-final hearing with no receipt still fits them.
    AND h.is_final IS NOT TRUE
    AND NOT EXISTS (SELECT 1 FROM public.conduct_hearing_receipts r
                     WHERE r.hearing_id = h.id AND r.tenant_id = h.tenant_id)
UNION ALL
SELECT 'E2E_LIBRARY_TITLE=' || t.title FROM public.library_titles t
  WHERE t.id = '5e1f0029-0000-4000-8000-000000000001'::uuid AND t.tenant_id = '${tenantId}'::uuid
    AND t.organization_id = '${schoolId}'::uuid AND t.is_active
UNION ALL
SELECT 'E2E_LIBRARY_COPY_IDENTIFIER=' || c.copy_identifier FROM public.library_copies c
  WHERE c.id = '5e1f0029-0000-4000-8000-000000000002'::uuid AND c.tenant_id = '${tenantId}'::uuid
    AND c.organization_id = '${schoolId}'::uuid AND c.status = 'available' AND c.retired_at IS NULL
    AND NOT EXISTS (SELECT 1 FROM public.library_borrowings b
                     WHERE b.copy_id = c.id AND b.tenant_id = c.tenant_id AND b.returned_date IS NULL)
UNION ALL
SELECT 'E2E_LIBRARY_BORROWER_ID=' || st.id FROM public.students st
  WHERE st.id = '5e1f0007-0000-4000-8000-00000000003a'::uuid AND st.tenant_id = '${tenantId}'::uuid
    AND st.organization_id = '${schoolId}'::uuid AND st.deleted_at IS NULL
UNION ALL
SELECT 'E2E_TRANSPORT_DRAFT_ROUTE_NAME=' || r.route_name FROM public.transport_routes r
  WHERE r.id = '5e1f002a-0000-4000-8000-000000000001'::uuid AND r.tenant_id = '${tenantId}'::uuid
    AND r.organization_id = '${schoolId}'::uuid AND r.is_active
UNION ALL
SELECT 'E2E_TRANSPORT_TRIP_PURPOSE=' || tr.purpose FROM public.transport_trips tr
  WHERE tr.id = '5e1f002a-0000-4000-8000-000000000014'::uuid AND tr.tenant_id = '${tenantId}'::uuid
    AND tr.organization_id = '${schoolId}'::uuid
UNION ALL
SELECT 'E2E_TRANSPORT_LEARNER_ADMISSION=' || st.admission_number FROM public.students st
  WHERE st.id = '5e1f0007-0000-4000-8000-000000000038'::uuid AND st.tenant_id = '${tenantId}'::uuid
    AND st.organization_id = '${schoolId}'::uuid AND st.deleted_at IS NULL
    AND EXISTS (SELECT 1 FROM public.transport_handover_authorities ha
                 WHERE ha.student_id = st.id AND ha.tenant_id = st.tenant_id AND ha.organization_id = st.organization_id
                   AND ha.revoked_at IS NULL AND ha.valid_from <= now() AND (ha.valid_to IS NULL OR ha.valid_to > now()))
UNION ALL
SELECT 'E2E_TRANSPORT_NOCONSENT_ADMISSION=' || st.admission_number FROM public.students st
  WHERE st.id = '5e1f0007-0000-4000-8000-000000000039'::uuid AND st.tenant_id = '${tenantId}'::uuid
    AND st.organization_id = '${schoolId}'::uuid AND st.deleted_at IS NULL
    AND NOT EXISTS (SELECT 1 FROM public.transport_handover_authorities ha
                     WHERE ha.student_id = st.id AND ha.tenant_id = st.tenant_id)
UNION ALL
SELECT 'E2E_ASSET_NAME=' || a.asset_name FROM public.assets a
  WHERE a.id = '5e1f002b-0000-4000-8000-000000000002'::uuid AND a.tenant_id = '${tenantId}'::uuid
    AND a.organization_id = '${schoolId}'::uuid AND a.status = 'available'
UNION ALL
SELECT 'E2E_ASSET_RECIPIENT_NAME=' || p.full_name FROM public.staff s
  JOIN public.profiles p ON p.id = s.user_id
  WHERE s.id = '5e1f000f-0000-4000-8000-000000000003'::uuid AND s.tenant_id = '${tenantId}'::uuid
    AND s.organization_id = '${schoolId}'::uuid AND p.full_name IS NOT NULL
UNION ALL
SELECT 'E2E_STOCK_ITEM_ID=' || i.id FROM public.store_items i
  WHERE i.id = '5e1f002c-0000-4000-8000-000000000001'::uuid AND i.tenant_id = '${tenantId}'::uuid
    AND i.organization_id = '${schoolId}'::uuid
UNION ALL
SELECT 'E2E_STOCK_COUNTED_QUANTITY=' || trim_scale(sum(m.quantity) - 3)::text FROM public.stock_movements m
  WHERE m.item_id = '5e1f002c-0000-4000-8000-000000000001'::uuid AND m.tenant_id = '${tenantId}'::uuid
    AND m.organization_id = '${schoolId}'::uuid AND m.bucket = 'ON_HAND'
  HAVING sum(m.quantity) > 3;
`;
