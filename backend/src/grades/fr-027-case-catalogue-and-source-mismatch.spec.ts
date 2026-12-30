import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  ACTIVATION_CASE_CATALOGUE,
  catalogueCase,
} from './transcript-activation-case-catalogue.helper';
import { runActivationEvidence } from './transcript-activation-evidence.helper';
import { TranscriptActivationEvidenceService } from './transcript-activation-evidence.service';
import { GpaProjectionService } from './gpa-projection.service';
import { GpaRuleService } from './gpa-rule.service';
import { GPA_PROJECTION_SOURCE_MISMATCH } from './gpa-projection-source-mismatch.helper';
import { gradeStaffSchoolWhere } from './grades-read-authorization.helper';
import { loadCompleteGpaRows } from './grades-complete-read.helper';

jest.mock('./grades-read-authorization.helper', () => ({
  gradeStaffSchoolWhere: jest.fn(),
}));
jest.mock('./grades-complete-read.helper', () => ({
  ...jest.requireActual('./grades-complete-read.helper'),
  loadCompleteGpaRows: jest.fn(),
}));

/**
 * FR-027 (BP-BLUEPRINT-0594-001): every evidence case defines the expected authoritative
 * result or denial, the observable signal, containment and recovery; and a GPA source
 * that changes during a generation is signalled 409 naming the original generation,
 * writes nothing and keeps the last valid projection readable.
 */

describe('FR-027 every evidence case carries its catalogue definition', () => {
  it('FR-027 each reported case has a non-empty expected, signal, containment and operator/user recovery', async () => {
    const report = await new TranscriptActivationEvidenceService().report();
    expect(report.cases.length).toBeGreaterThan(0);
    for (const c of report.cases) {
      expect(c.expected).toEqual(expect.any(String));
      expect(c.expected.length).toBeGreaterThan(0);
      expect(c.signal.length).toBeGreaterThan(0);
      expect(c.containment.length).toBeGreaterThan(0);
      expect(c.recovery.operator.length).toBeGreaterThan(0);
      expect(c.recovery.user.length).toBeGreaterThan(0);
    }
  });

  it('FR-027 the catalogue has exactly one entry per reported case code', async () => {
    const { cases } = await runActivationEvidence();
    const codes = cases.map((c) => c.code).sort();
    expect(Object.keys(ACTIVATION_CASE_CATALOGUE).sort()).toEqual(codes);
    expect(new Set(codes).size).toBe(codes.length);
  });

  it('FR-027 a case with no catalogue entry is failed, never passed', () => {
    const result = catalogueCase({
      code: 'FR026.unknown.new_case',
      status: 'passed',
      detail: 'ran',
    });
    expect(result.status).toBe('failed');
    expect(result.detail).toContain('no FR-027 catalogue entry');
  });

  it('FR-027 a catalogued case keeps its own status and detail', () => {
    const result = catalogueCase({
      code: 'FR026.boundary.integer_and_decimal',
      status: 'passed',
      detail: 'ok',
    });
    expect(result).toMatchObject({ status: 'passed', detail: 'ok' });
    expect(result.expected).toBe(
      ACTIVATION_CASE_CATALOGUE['FR026.boundary.integer_and_decimal'].expected,
    );
  });

  it('FR-027 the race families stay not_evidenced with a recovery naming the open question', async () => {
    const { cases } = await runActivationEvidence();
    const races = cases.filter((c) => c.code.includes('race'));
    expect(races.map((c) => c.status)).toEqual([
      'not_evidenced',
      'not_evidenced',
    ]);
    for (const r of races)
      expect(r.recovery.operator).toContain('database-backed');
  });
});

const TENANT = 'tenant-A';
const USER = 'registrar-1';
const STUDENT = '30000000-0000-4000-8000-000000000001';
const INTENT = '7a8b9c0d-1e2f-4a3b-8c4d-5e6f7a8b9c0d';
const RETAINED = 'proj-retained';

const COMPLETE = {
  publication_states: 'published',
  periods: 'all_terms',
  attempted_vs_earned: 'earned_credits',
  transfer: 'include',
  failed: 'include_zero',
  withdrawn: 'exclude',
  incomplete: 'exclude',
  repeats: 'latest_attempt',
  amnesty: 'none',
  programme_change: 'carry_forward',
  rounding: 'half_up_2dp',
};

const SCALE_ROW = {
  version_no: 1,
  spec: {
    bands: [
      { label: 'A', points: '4' },
      { label: 'B', points: '3' },
    ].map((b) => ({
      ...b,
      lower: '0',
      upper: '100',
      lower_inclusive: true,
      upper_inclusive: true,
    })),
  },
};

const course = (id: string, grade: string, credits: number) => ({
  id,
  grade,
  credits_earned: new Prisma.Decimal(credits),
  semester_id: 'sem-1',
  course_id: id,
  status: 'enrolled',
  courses: { credit_hours: credits },
});

const BEFORE = [course('c-1', 'A', 3), course('c-2', 'B', 3)];
const CORRECTED = [course('c-1', 'A', 3), course('c-2', 'A', 3)];

const retained = {
  id: RETAINED,
  tenant_id: TENANT,
  student_id: STUDENT,
  version_no: 1,
  intent_id: '00000000-0000-4000-8000-000000000001',
  rule_version_no: 1,
  content_address: 'sha256:' + 'a'.repeat(64),
  source_count: 2,
  gpa: new Prisma.Decimal('3.50'),
  total_credits: new Prisma.Decimal('6'),
  total_grade_points: new Prisma.Decimal('21'),
  supersedes: null,
  created_by: USER,
};

function setup(ruleVersions: number[] = [1]) {
  (gradeStaffSchoolWhere as jest.Mock).mockResolvedValue({
    students: { school_id: 'school-1' },
  });
  const ruleFind = jest.fn();
  for (const v of ruleVersions) {
    ruleFind.mockResolvedValueOnce({ version_no: v, treatments: COMPLETE });
  }
  ruleFind.mockResolvedValue({
    version_no: ruleVersions[ruleVersions.length - 1],
    treatments: COMPLETE,
  });
  const tx = {
    gpa_projections: {
      findFirst: jest.fn().mockResolvedValue(retained),
      create: jest
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({ id: 'proj-new', ...data }),
        ),
    },
  };
  const prisma = {
    student_program_enrollments: {
      findFirst: jest.fn().mockResolvedValue({ id: 'enr-1' }),
    },
    gpa_rule_versions: { findFirst: ruleFind },
    grading_scale_versions: {
      findFirst: jest.fn().mockResolvedValue(SCALE_ROW),
    },
    gpa_projections: {
      findFirst: jest
        .fn()
        .mockImplementation(({ orderBy }) =>
          Promise.resolve(orderBy ? retained : null),
        ),
    },
    $transaction: jest.fn((fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  const service = new GpaProjectionService(
    prisma as never,
    audit as never,
    new GpaRuleService(prisma as never, audit as never),
  );
  return { service, prisma, tx, audit };
}

const body = (error: unknown) =>
  (error as ConflictException).getResponse() as Record<string, unknown> & {
    original_generation: Record<string, unknown>;
  };

beforeEach(() => jest.clearAllMocks());

describe('FR-027 GPA projection source mismatch is signalled and reconciled to the original generation', () => {
  it('FR-027 a result corrected between freeze and append is 409 GPA.PROJECTION.SOURCE_MISMATCH naming the original generation and writing nothing', async () => {
    (loadCompleteGpaRows as jest.Mock)
      .mockResolvedValueOnce(BEFORE)
      .mockResolvedValueOnce(CORRECTED);
    const { service, prisma, tx, audit } = setup();
    const error = await service
      .publish(TENANT, USER, STUDENT, { intent_id: INTENT })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ConflictException);
    const res = body(error);
    expect(res.code).toBe(GPA_PROJECTION_SOURCE_MISMATCH);
    expect(res.original_generation).toMatchObject({
      intent_id: INTENT,
      rule_version_no: 1,
      source_count: 2,
    });
    expect(res.original_generation.content_address).toMatch(/^sha256:/);
    expect(res.observed).toMatchObject({ rule_version_no: 1 });
    expect(
      (res.observed as { content_address: string }).content_address,
    ).not.toBe(res.original_generation.content_address);
    expect(res.retained_projection_id).toBe(RETAINED);
    expect(String(res.reconcile)).toContain(INTENT);
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(tx.gpa_projections.create).not.toHaveBeenCalled();
    expect(audit.logAwait).not.toHaveBeenCalled();
  });

  it('FR-027 the retained projection read is scoped to tenant and student', async () => {
    (loadCompleteGpaRows as jest.Mock)
      .mockResolvedValueOnce(BEFORE)
      .mockResolvedValueOnce(CORRECTED);
    const { service, prisma } = setup();
    await service
      .publish(TENANT, USER, STUDENT, { intent_id: INTENT })
      .catch(() => null);
    expect(prisma.gpa_projections.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: TENANT, student_id: STUDENT },
        orderBy: { version_no: 'desc' },
      }),
    );
  });

  it('FR-027 a rule version that changes between the two reads is a source mismatch', async () => {
    (loadCompleteGpaRows as jest.Mock).mockResolvedValue(BEFORE);
    const { service, tx } = setup([1, 2]);
    const error = await service
      .publish(TENANT, USER, STUDENT, { intent_id: INTENT })
      .catch((e: unknown) => e);
    expect(body(error).code).toBe(GPA_PROJECTION_SOURCE_MISMATCH);
    expect(body(error).observed).toMatchObject({ rule_version_no: 2 });
    expect(tx.gpa_projections.create).not.toHaveBeenCalled();
  });

  it('FR-027 the last valid projection stays readable for authorized correction after a mismatch', async () => {
    (loadCompleteGpaRows as jest.Mock)
      .mockResolvedValueOnce(BEFORE)
      .mockResolvedValueOnce(CORRECTED);
    const { service } = setup();
    await service
      .publish(TENANT, USER, STUDENT, { intent_id: INTENT })
      .catch(() => null);
    await expect(service.current(TENANT, USER, STUDENT)).resolves.toMatchObject(
      {
        id: RETAINED,
        version_no: 1,
      },
    );
  });

  it('FR-027 an unchanged source appends the next version superseding the retained one, never overwriting it', async () => {
    (loadCompleteGpaRows as jest.Mock).mockResolvedValue(CORRECTED);
    const { service, tx } = setup();
    const row = await service.publish(TENANT, USER, STUDENT, {
      intent_id: INTENT,
    });
    expect(row).toMatchObject({ version_no: 2, supersedes: RETAINED });
    expect(tx.gpa_projections.create).toHaveBeenCalledTimes(1);
  });
});
