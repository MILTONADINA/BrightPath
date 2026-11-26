// P7 journey fixtures for the local staging seed (see seed/e2e-principals-p7.sql): non-secret ids only. This module
// creates no principal and no credential; it names the fixture keys and the read-only query that exports them to
// the git-ignored e2e-fixtures.local.env, exactly as seed/e2e-principals.mjs does for list A.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** The keys seed/e2e-principals.mjs merges into its FIXTURE_KEYS (and apps/portal/e2e/list-a-fixtures.ts reads). */
export const P7_FIXTURE_KEYS = [
  'E2E_ADMISSIONS_APPLICATION_ID',
  'E2E_REPORT_CARD_LEARNER_ID',
  'E2E_REPORT_CARD_TERM_ID',
  'E2E_BOARDING_DORMITORY_ID',
  'E2E_COMM_MESSAGE_ID',
];

/** Idempotent writer SQL (fixed ids, ON CONFLICT DO NOTHING); no psql variable, so it needs no stdin secret. */
export const readP7Sql = (seedDir) => readFileSync(join(seedDir, 'e2e-principals-p7.sql'), 'utf8');

/**
 * Read-only export query. The report-card learner is seed.sh's first learner of leaf school A (kind 7, n = 1) and
 * the term is its current term (kind 18, n = 1); both are checked to exist under the tenant and school.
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
    AND m.sender_id = '5e1f000d-0000-4000-8000-000000000003'::uuid;
`;
