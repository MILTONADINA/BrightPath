import { withGradingSystemsFindMany } from './grading-systems-findmany.spec-helper';
import {
  ConflictException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { GpaProjectionService } from './gpa-projection.service';
import { GpaProjectionController } from './gpa-projection.controller';
import { GpaRuleService } from './gpa-rule.service';
import { GpaProjectionDto } from './dto/gpa-projection.dto';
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
 * FR-009 / US-90.5 (BP-BLUEPRINT-0583-001): a GPA projection is content-addressed over one
 * frozen set of results and the rule in force, and a changed source appends the next
 * version that supersedes the last. FR-010 (BP-BLUEPRINT-0583-001): the cumulative_gpa
 * cache never authorizes a projection and a concurrent correction is an explicit conflict.
 * FR-027 (BP-BLUEPRINT-0594-001): a refusal writes nothing, names the retained projection
 * and is signalled with a coded reason. Exercised through the service and the controller.
 */

const TENANT = 'tenant-A';
const USER = 'registrar-1';
const STUDENT = '30000000-0000-4000-8000-000000000001';
const OTHER_STUDENT = '30000000-0000-4000-8000-000000000002';
const INTENT = '4d5e6f70-8192-4a3b-8c4d-5e6f70819203';
const RETAINED = 'proj-1';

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

const SCALE = [
  { letter: 'A', points: 4 },
  { letter: 'B', points: 3 },
];

// Legacy unversioned table. FR-010: the projection must ignore it.
const LEGACY_GRADE_RANGES = [
  { letter: 'A', points: 9 },
  { letter: 'B', points: 9 },
];

// The versioned scale in force: each band is labelled by the letter it grades.
const versionRow = (scale: typeof SCALE | null) =>
  scale === null
    ? null
    : {
        version_no: 1,
        spec: {
          bands: scale.map(({ letter, points }) => ({
            label: letter,
            lower: '0',
            upper: '100',
            lower_inclusive: true,
            upper_inclusive: true,
            points: String(points),
          })),
        },
      };

const course = (id: string, grade: string, credits: number) => ({
  id,
  grade,
  credits_earned: new Prisma.Decimal(credits),
  semester_id: 'sem-1',
  courses: { credit_hours: credits },
});

const ROWS = [course('c-1', 'A', 3), course('c-2', 'B', 3)];

const projection = (overrides: Record<string, unknown> = {}) => ({
  id: 'proj-x',
  tenant_id: TENANT,
  student_id: STUDENT,
  version_no: 1,
  intent_id: INTENT,
  rule_version_no: 1,
  content_address: 'sha256:' + '0'.repeat(64),
  source_count: 2,
  gpa: new Prisma.Decimal('3.50'),
  total_credits: new Prisma.Decimal('6'),
  total_grade_points: new Prisma.Decimal('21'),
  supersedes: null,
  created_by: USER,
  ...overrides,
});

type Opts = {
  inScope?: boolean;
  rule?: { version_no: number; treatments: Record<string, unknown> } | null;
  scale?: typeof SCALE | null;
  rows?: typeof ROWS;
  latest?: ReturnType<typeof projection> | null;
  replay?: ReturnType<typeof projection> | null;
  createError?: unknown;
};

function setup(opts: Opts = {}) {
  (gradeStaffSchoolWhere as jest.Mock).mockResolvedValue({
    students: { school_id: 'school-1' },
  });
  (loadCompleteGpaRows as jest.Mock).mockResolvedValue(opts.rows ?? ROWS);
  const rule =
    opts.rule === undefined
      ? { version_no: 1, treatments: COMPLETE }
      : opts.rule;
  const latest = opts.latest ?? null;
  const tx = {
    gpa_projections: {
      findFirst: jest.fn().mockResolvedValue(latest),
      create: jest
        .fn()
        .mockImplementation(({ data }) =>
          opts.createError
            ? Promise.reject(opts.createError)
            : Promise.resolve({ id: 'proj-new', ...data }),
        ),
    },
  };
  const prisma = {
    student_program_enrollments: {
      findFirst: jest
        .fn()
        .mockResolvedValue(opts.inScope === false ? null : { id: 'enr-1' }),
      findMany: jest.fn().mockResolvedValue([]),
    },
    gpa_rule_versions: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          rule
            ? { version_no: rule.version_no, treatments: rule.treatments }
            : null,
        ),
    },
    grading_scale_versions: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          versionRow(opts.scale === undefined ? SCALE : opts.scale),
        ),
    },
    grading_systems: withGradingSystemsFindMany({
      findFirst: jest
        .fn()
        .mockResolvedValue({ grade_ranges: LEGACY_GRADE_RANGES }),
    }),
    gpa_projections: {
      findFirst: jest.fn().mockImplementation(({ orderBy }) => {
        if (orderBy) return Promise.resolve(latest);
        return Promise.resolve(opts.replay ?? null);
      }),
    },
    $transaction: jest.fn((fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  const rules = new GpaRuleService(prisma as never, audit as never);
  const service = new GpaProjectionService(
    prisma as never,
    audit as never,
    rules,
  );
  const controller = new GpaProjectionController(service);
  return { service, controller, prisma, tx, audit };
}

const dto = (): GpaProjectionDto => ({ intent_id: INTENT }) as GpaProjectionDto;

const coded = (error: unknown) =>
  (error as UnprocessableEntityException).getResponse();

const req = { user: { sub: USER, tenant_id: TENANT } } as never;

beforeEach(() => jest.clearAllMocks());

describe('FR-009 / US-90.5 GPA projection is content-addressed over frozen results', () => {
  it('FR-009 publishes version 1 with a sha256 address over the frozen rows, the rule and the scale', async () => {
    const { service, tx, audit } = setup();
    await service.publish(TENANT, USER, STUDENT, dto());
    const data = tx.gpa_projections.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: TENANT,
      student_id: STUDENT,
      version_no: 1,
      supersedes: null,
      rule_version_no: 1,
      source_count: 2,
    });
    expect(data.content_address).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(data.gpa).toEqual(new Prisma.Decimal('3.5'));
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceType: 'GpaProjection',
        action: 'CREATE',
      }),
      { tx: expect.anything() },
    );
  });

  it('FR-007 projection reads only published course results', async () => {
    const { service } = setup();
    await service.publish(TENANT, USER, STUDENT, dto());
    expect(loadCompleteGpaRows).toHaveBeenCalledWith(
      expect.anything(),
      TENANT,
      STUDENT,
      { publishedOnly: true },
    );
  });

  it('US-90.5 replaying the same frozen set and rule gives the identical content-addressed digest', async () => {
    const first = setup();
    await first.service.publish(TENANT, USER, STUDENT, dto());
    const second = setup({ rows: [...ROWS].reverse() });
    await second.service.publish(TENANT, USER, STUDENT, dto());
    expect(
      second.tx.gpa_projections.create.mock.calls[0][0].data.content_address,
    ).toBe(
      first.tx.gpa_projections.create.mock.calls[0][0].data.content_address,
    );
  });

  it('US-90.5 a correction after snapshot capture supersedes the prior version with lineage in one transaction', async () => {
    const latest = projection({
      id: RETAINED,
      content_address: 'sha256:' + 'a'.repeat(64),
    });
    const { service, tx, audit } = setup({ latest });
    const row = await service.publish(TENANT, USER, STUDENT, dto());
    expect(row).toMatchObject({ version_no: 2, supersedes: RETAINED });
    expect(tx.gpa_projections.create.mock.calls[0][0].data).toMatchObject({
      version_no: 2,
      supersedes: RETAINED,
    });
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        changes: expect.objectContaining({ supersedes: RETAINED }),
      }),
      { tx: expect.anything() },
    );
  });

  it('FR-009 an unchanged recompute returns the existing version and appends nothing', async () => {
    const first = setup();
    await first.service.publish(TENANT, USER, STUDENT, dto());
    const address =
      first.tx.gpa_projections.create.mock.calls[0][0].data.content_address;
    const same = setup({
      latest: projection({ id: RETAINED, content_address: address }),
    });
    const row = await same.service.publish(TENANT, USER, STUDENT, dto());
    expect(row).toMatchObject({ id: RETAINED });
    expect(same.tx.gpa_projections.create).not.toHaveBeenCalled();
  });

  it('FR-009 replaying the same intent returns the stored projection without a write', async () => {
    const { service, tx } = setup({
      replay: projection({ id: 'proj-replay', intent_id: INTENT }),
    });
    const row = await service.publish(TENANT, USER, STUDENT, dto());
    expect(row).toMatchObject({ id: 'proj-replay' });
    expect(tx.gpa_projections.create).not.toHaveBeenCalled();
  });

  it('FR-009 route: POST publishes through the controller and GET reads the latest; none is 404', async () => {
    const { controller, tx } = setup();
    await controller.publish(STUDENT, dto(), req);
    expect(tx.gpa_projections.create).toHaveBeenCalledTimes(1);

    const none = setup({ latest: null });
    await expect(none.controller.current(STUDENT, req)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    const latest = setup({ latest: projection({ id: RETAINED }) });
    await expect(
      latest.controller.current(STUDENT, req),
    ).resolves.toMatchObject({ id: RETAINED });
  });
});

describe('FR-010 the cumulative_gpa cache is never evidence and a race is a conflict', () => {
  it('FR-010 never reads the cumulative_gpa cache, so a stale cached value cannot change the projection', async () => {
    const { service, prisma, tx } = setup();
    (
      prisma.student_program_enrollments.findMany as jest.Mock
    ).mockResolvedValue([{ cumulative_gpa: new Prisma.Decimal('9.99') }]);
    await service.publish(TENANT, USER, STUDENT, dto());
    expect(prisma.student_program_enrollments.findMany).not.toHaveBeenCalled();
    expect(tx.gpa_projections.create.mock.calls[0][0].data.gpa).toEqual(
      new Prisma.Decimal('3.5'),
    );
  });

  it('FR-010 changing legacy grade_ranges does not change a projection', async () => {
    const { service, prisma, tx } = setup();
    await service.publish(TENANT, USER, STUDENT, dto());
    expect(prisma.grading_systems.findFirst).not.toHaveBeenCalled();
    expect(tx.gpa_projections.create.mock.calls[0][0].data.gpa).toEqual(
      new Prisma.Decimal('3.5'),
    );
  });

  it('FR-010 a concurrent source correction that wins the version is an explicit 409, never a mixed row', async () => {
    const p2002 = new Prisma.PrismaClientKnownRequestError('unique', {
      code: 'P2002',
      clientVersion: 'test',
    });
    const { service } = setup({ createError: p2002 });
    await expect(
      service.publish(TENANT, USER, STUDENT, dto()),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});

describe('FR-027 an incomplete calculation is refused and the last valid projection is retained', () => {
  const refusal = async (opts: Opts) => {
    const { service, tx } = setup({
      latest: projection({ id: RETAINED }),
      ...opts,
    });
    const error = await service
      .publish(TENANT, USER, STUDENT, dto())
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(UnprocessableEntityException);
    expect(tx.gpa_projections.create).not.toHaveBeenCalled();
    return coded(error) as Record<string, unknown>;
  };

  it('FR-027 an incomplete rule is refused naming the missing element, retaining the last valid projection', async () => {
    const body = await refusal({
      rule: { version_no: 1, treatments: { ...COMPLETE, rounding: undefined } },
    });
    expect(body).toMatchObject({
      code: 'GPA.RULE.INCOMPLETE',
      missing: ['rounding'],
      retained_projection_id: RETAINED,
    });
  });

  it('FR-027 a missing rule is refused 422 GPA.RULE.MISSING with nothing written', async () => {
    const body = await refusal({ rule: null });
    expect(body).toMatchObject({
      code: 'GPA.RULE.MISSING',
      retained_projection_id: RETAINED,
    });
  });

  it('FR-027 no grading scale in force is refused, never a guessed scale', async () => {
    const body = await refusal({ scale: null });
    expect(body).toMatchObject({
      code: 'GRADING.SCALE.NOT_CONFIGURED',
      retained_projection_id: RETAINED,
    });
  });

  it('FR-027 a recorded letter the scale does not define is named and refused, never dropped from the GPA', async () => {
    const body = await refusal({ rows: [course('c-3', 'Z', 3)] });
    expect(body).toMatchObject({
      code: 'GPA.SCALE.UNMAPPED_GRADE',
      missing: ['Z'],
    });
  });

  it('FR-010 a letter that two scale bands both label is unmapped and refused, never guessed', async () => {
    const body = await refusal({
      scale: [
        { letter: 'A', points: 4 },
        { letter: 'A', points: 3 },
        { letter: 'B', points: 3 },
      ],
    });
    expect(body).toMatchObject({
      code: 'GPA.SCALE.UNMAPPED_GRADE',
      missing: ['A'],
      retained_projection_id: RETAINED,
    });
  });

  it('FR-027 a student outside the caller schools is not found (ADR-006) and no rows are read', async () => {
    const { service, prisma, tx } = setup({ inScope: false });
    await expect(
      service.publish(TENANT, USER, OTHER_STUDENT, dto()),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.student_program_enrollments.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: TENANT }),
      }),
    );
    expect(tx.gpa_projections.create).not.toHaveBeenCalled();
    expect(loadCompleteGpaRows).not.toHaveBeenCalled();
  });
});

describe('BP-BLUEPRINT-0583-001 FR-009 deterministic content-addressed projection with lineage', () => {
  const addressOf = async (opts: Opts) => {
    const { service, tx } = setup(opts);
    await service.publish(TENANT, USER, STUDENT, dto());
    return tx.gpa_projections.create.mock.calls[0][0].data
      .content_address as string;
  };

  it('BP-BLUEPRINT-0583-001 FR-009 the address changes when a frozen source grade changes and when the named rule changes, and not otherwise', async () => {
    const base = await addressOf({});
    expect(await addressOf({})).toBe(base);
    expect(
      await addressOf({ rows: [course('c-1', 'A', 3), course('c-2', 'A', 3)] }),
    ).not.toBe(base);
    expect(
      await addressOf({
        rule: {
          version_no: 2,
          treatments: { ...COMPLETE, repeats: 'all_attempts' },
        },
      }),
    ).not.toBe(base);
  });

  it('BP-BLUEPRINT-0583-001 FR-009 a rule-version change over identical results supersedes the old projection and records the rule version', async () => {
    const first = await addressOf({});
    const { service, tx } = setup({
      latest: projection({ id: RETAINED, content_address: first }),
      rule: {
        version_no: 2,
        treatments: { ...COMPLETE, withdrawn: 'include' },
      },
    });
    const row = await service.publish(TENANT, USER, STUDENT, dto());
    expect(row).toMatchObject({ version_no: 2, supersedes: RETAINED });
    expect(tx.gpa_projections.create.mock.calls[0][0].data).toMatchObject({
      rule_version_no: 2,
      supersedes: RETAINED,
    });
  });

  it('BP-BLUEPRINT-0583-001 FR-009 the projection and its audit are written only inside one transaction, scoped to the tenant and student', async () => {
    const { service, prisma, tx, audit } = setup();
    await service.publish(TENANT, USER, STUDENT, dto());
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(Object.keys(prisma.gpa_projections)).toEqual(['findFirst']);
    expect(tx.gpa_projections.create).toHaveBeenCalledTimes(1);
    expect(audit.logAwait.mock.calls[0][1]).toEqual({ tx: expect.anything() });
    expect(tx.gpa_projections.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          student_id: STUDENT,
        }),
      }),
    );
  });
});

describe('BP-BLUEPRINT-0583-001 FR-010 no cache is authority and a race is never mixed output', () => {
  it('BP-BLUEPRINT-0583-001 FR-010 a stale cache cannot suppress a recomputation: a changed source supersedes even when the cache holds the old GPA', async () => {
    const stale = projection({
      id: RETAINED,
      gpa: new Prisma.Decimal('3.50'),
      content_address: 'sha256:' + 'b'.repeat(64),
    });
    const { service, prisma, tx } = setup({
      latest: stale,
      rows: [course('c-1', 'A', 3), course('c-2', 'A', 3)],
    });
    (
      prisma.student_program_enrollments.findMany as jest.Mock
    ).mockResolvedValue([{ cumulative_gpa: new Prisma.Decimal('3.50') }]);
    const row = await service.publish(TENANT, USER, STUDENT, dto());
    expect(row).toMatchObject({ version_no: 2, supersedes: RETAINED });
    expect(tx.gpa_projections.create.mock.calls[0][0].data.gpa).toEqual(
      new Prisma.Decimal('4'),
    );
    expect(prisma.student_program_enrollments.findMany).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0583-001 FR-010 a lost version race writes no audit row and no second projection', async () => {
    const p2002 = new Prisma.PrismaClientKnownRequestError('unique', {
      code: 'P2002',
      clientVersion: 'test',
    });
    const { service, tx, audit } = setup({ createError: p2002 });
    await expect(
      service.publish(TENANT, USER, STUDENT, dto()),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.gpa_projections.create).toHaveBeenCalledTimes(1);
    expect(audit.logAwait).not.toHaveBeenCalled();
  });
});

describe('BP-BLUEPRINT-0583-001 US-90.5 replaying a frozen set and rule gives one content address', () => {
  const addressOf = async (opts: Opts) => {
    const { service, tx } = setup(opts);
    await service.publish(TENANT, USER, STUDENT, dto());
    return tx.gpa_projections.create.mock.calls[0][0].data
      .content_address as string;
  };

  it('BP-BLUEPRINT-0583-001 US-90.5 two fresh computations in any row order share a sha256 address, and a later correction supersedes with lineage while the old address is retained', async () => {
    const first = await addressOf({});
    const reordered = await addressOf({ rows: [...ROWS].reverse() });
    expect(first).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(reordered).toBe(first);

    // A correction to c-2 after the snapshot: the recompute supersedes the retained row.
    const retained = projection({ id: RETAINED, content_address: first });
    const { service, tx } = setup({
      latest: retained,
      rows: [course('c-1', 'A', 3), course('c-2', 'A', 3)],
    });
    const next = await service.publish(TENANT, USER, STUDENT, dto());
    expect(next).toMatchObject({ version_no: 2, supersedes: RETAINED });
    expect(
      tx.gpa_projections.create.mock.calls[0][0].data.content_address,
    ).not.toBe(first);
    // The retained projection is only read, never updated or deleted.
    expect(Object.keys(tx.gpa_projections).sort()).toEqual([
      'create',
      'findFirst',
    ]);
    expect(retained.content_address).toBe(first);
  });
});
