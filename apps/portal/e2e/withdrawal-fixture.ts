import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { journeyUuid } from './enrolment-journey-evidence';

/** Local synthetic bootstrap only; never reset a consumed enrolment or a rate-control row. */
export function withdrawalFixtureSql(template: string, learner: string, enrolment: string): string {
  for (const id of [template, learner, enrolment]) journeyUuid(id);
  return `WITH source AS (
    SELECT e.*, s.organization_id, s.date_of_birth, s.gender
    FROM public.student_enrollments e
    JOIN public.students s ON s.id = e.student_id AND s.tenant_id = e.tenant_id
    WHERE e.id = '${template}'::uuid
      AND e.tenant_id = '5e1f0001-0000-4000-8000-000000000001'::uuid
      AND s.organization_id = '5e1f0002-0000-4000-8000-000000000001'::uuid
  ), learner AS (
    INSERT INTO public.students (id, tenant_id, organization_id, admission_number,
      first_name, last_name, date_of_birth, gender, enrollment_date, current_status)
    SELECT '${learner}'::uuid, tenant_id, organization_id, 'E2E-WITHDRAW-${learner}',
      'E2E', 'Withdrawal', date_of_birth, gender, current_date - 1, 'active' FROM source
    RETURNING id, tenant_id
  )
  INSERT INTO public.student_enrollments (id, tenant_id, student_id, academic_year_id,
    grade_level_id, class_section_id, status, enrollment_date)
  SELECT '${enrolment}'::uuid, source.tenant_id, learner.id, source.academic_year_id,
    source.grade_level_id, source.class_section_id, 'enrolled', current_date - 1
  FROM source JOIN learner ON learner.tenant_id = source.tenant_id RETURNING id;`;
}

export function requireWithdrawalFixtureTarget(env: NodeJS.ProcessEnv): string {
  assert.equal(env.COMPOSE_PROJECT_NAME, 'bp-v1b-20261127', 'withdrawal bootstrap requires local stack B');
  const url = new URL(env.APP_URL ?? '');
  assert.equal(url.origin, 'https://bp-staging-b.localhost:19443', 'withdrawal bootstrap requires local stack B URL');
  return 'bp-v1b-20261127-db-1';
}

export function freshWithdrawalEnrolment(template: string): string {
  const container = requireWithdrawalFixtureTarget(process.env);
  const enrolment = randomUUID();
  const statement = withdrawalFixtureSql(template, randomUUID(), enrolment);
  const result = execFileSync('docker', [
    'exec', '-i', container, 'psql', '-X', '-U', 'postgres', '-d', 'postgres',
    '-v', 'ON_ERROR_STOP=1', '-Atq',
  ], { input: statement, encoding: 'utf8', timeout: 30_000 }).trim();
  assert.equal(result, enrolment, 'fresh synthetic active enrolment must be inserted exactly once');
  return journeyUuid(result);
}
