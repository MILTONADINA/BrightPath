/**
 * Feature 77 FR-025: the thesis statements on a real PostgreSQL engine in every
 * backend test run, so a predicate that goes missing fails a gate. PGlite runs
 * in a child process (jest cannot load it, see scale-pglite-runner.mjs) on a
 * schema holding only the columns the reads and fixtures name; the whole
 * migration chain is covered by the .postgres.integration.spec.ts twin. Driven
 * through UniversityDashboardService, the service the DVC routes call.
 */
import { Test } from '@nestjs/testing';
import type { Prisma } from '@prisma/client';
import { execFileSync } from 'child_process';
import { join } from 'path';
import { PrismaService } from '../prisma/prisma.service';
import { UniversityDashboardService } from './university-dashboard.service';
import {
  fixtures,
  thesisReadCases,
} from './university-thesis-read.cases.spec-helper';

const BACKEND = join(__dirname, '../..');
const RUNNER = join(__dirname, '../queues/scale-pglite-runner.mjs');

const table = (name: string, columns: string) =>
  `CREATE TABLE public.${name} (id uuid PRIMARY KEY, ${columns});`;
const scoped = 'tenant_id uuid NOT NULL, organization_id uuid NOT NULL';

const SCHEMA = [
  table(
    'tenants',
    'name text, type text, slug text, country_code text, timezone text',
  ),
  table(
    'students',
    `${scoped}, admission_number text, first_name text, last_name text`,
  ),
  table(
    'student_program_enrollments',
    'tenant_id uuid NOT NULL, student_id uuid, program_id uuid, admission_year int, expected_completion_year int, registration_number text',
  ),
  table(
    'research_projects',
    'tenant_id uuid NOT NULL, student_program_enrollment_id uuid, title text, research_type text, supervisor_id uuid',
  ),
  table(
    'research_thesis_submissions',
    `${scoped}, project_id uuid, version int, content_digest text, receipt_id text, submitted_by uuid, intent_id uuid, intent_digest text, created_at timestamptz, UNIQUE (tenant_id, project_id, version)`,
  ),
  table(
    'research_results',
    `${scoped}, project_id uuid, version int, outcome_label text, reasons jsonb, award_projection text, issued_by uuid, intent_id uuid, intent_digest text`,
  ),
  table(
    'examiner_appointments',
    `${scoped}, project_id uuid, examiner_id uuid, external boolean, rule_version int, appointed_by uuid, intent_id uuid, intent_digest text`,
  ),
  table(
    'research_school_time_policies',
    `${scoped}, timezone text, timezone_rule_version text, intent_id uuid, intent_digest text, recorded_by uuid, recorded_at timestamptz`,
  ),
  table(
    'thesis_submissions',
    'tenant_id uuid, student_id uuid, program_id uuid, title text, thesis_type text, supervisor_id uuid, status text, grade text',
  ),
].join('\n');

type Result = { rows?: Record<string, unknown>[]; error?: string };

function queryRaw(statement: Prisma.Sql) {
  const steps = [
    { sql: `${SCHEMA}\n${fixtures}` },
    { sql: statement.text, values: statement.values },
  ];
  const out = JSON.parse(
    execFileSync(process.execPath, [RUNNER], {
      input: JSON.stringify(steps),
      cwd: BACKEND,
    }).toString(),
  ) as Result[];
  const errors = out.map((result) => result.error).filter(Boolean);
  if (errors.length) throw new Error(errors.join('; '));
  // Timestamps cross the process boundary as text; Prisma returns a Date.
  return Promise.resolve(
    (out[1].rows ?? []).map((row) =>
      typeof row.submitted_at === 'string'
        ? { ...row, submitted_at: new Date(row.submitted_at) }
        : row,
    ),
  );
}

describe('FR-025 thesis statements on PostgreSQL (PGlite)', () => {
  jest.setTimeout(120_000);

  let service: UniversityDashboardService;
  beforeAll(async () => {
    const none = { count: () => Promise.resolve(0) };
    const module = await Test.createTestingModule({
      providers: [
        UniversityDashboardService,
        {
          provide: PrismaService,
          useValue: {
            $queryRaw: queryRaw,
            faculties: none,
            academic_departments: none,
            research_projects: none,
          },
        },
      ],
    }).compile();
    service = module.get(UniversityDashboardService);
  });

  thesisReadCases({
    stats: (context) => service.getDVCStats(context),
    theses: (context) => service.getThesisSubmissions(context),
    pending: (context, page, limit) =>
      service.getDVCPending(context, 'thesis', { page, limit }),
  });
});
