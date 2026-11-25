import {
  ConflictException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ResultMappingService } from './result-mapping.service';
import { ResultMappingController } from './result-mapping.controller';
import { GradingScaleVersionService } from './grading-scale-version.service';
import { ResultMappingDto } from './dto/result-mapping.dto';

/**
 * FR-005 (BP-BLUEPRINT-0581-001): a label and exact grade points are derived only from
 * a verified result and the scale in force; provenance is stored with the mapping.
 * FR-006 (BP-BLUEPRINT-0581-001): a draft or stale scale and a client-supplied value
 * never overwrite a mapping; a correction keeps the original and appends a superseding
 * version. Exercised through the service, the DTO whitelist and the controller route.
 */

const TENANT = 'tenant-A';
const USER = 'registrar-1';
const GRADE = '40000000-0000-4000-8000-000000000001';
const INTENT_A = '8b2d3e4f-6a7b-4c8d-9e0f-1a2b3c4d5e6f';
const INTENT_B = '9c3e4f5a-7b8c-4d9e-8f1a-2b3c4d5e6f70';
const SCALE_ID = '11111111-1111-4111-8111-111111111111';

const SCALE_SPEC = {
  input_unit: 'percent',
  resolution_places: 0,
  domain_min: '0',
  domain_max: '100',
  rounding: null,
  bands: [
    {
      label: 'F',
      lower: '0',
      upper: '70',
      lower_inclusive: true,
      upper_inclusive: false,
      points: '0',
    },
    {
      label: 'C',
      lower: '70',
      upper: '100',
      lower_inclusive: true,
      upper_inclusive: true,
      points: '2',
    },
  ],
};

const grade = (
  marks: string,
  max = 100,
): {
  id: string;
  marks_obtained: Prisma.Decimal;
  max_marks: number;
  verified_at: Date | null;
} => ({
  id: GRADE,
  marks_obtained: new Prisma.Decimal(marks),
  max_marks: max,
  verified_at: new Date('2026-11-01T00:00:00Z'),
});

const mapping = (overrides: Record<string, unknown> = {}) => ({
  id: 'map-1',
  tenant_id: TENANT,
  grade_id: GRADE,
  version_no: 1,
  intent_id: INTENT_A,
  scale_version_id: SCALE_ID,
  source_marks: new Prisma.Decimal('69.50'),
  source_max_marks: 100,
  source_percent: new Prisma.Decimal('69.5'),
  label: 'F',
  points: new Prisma.Decimal('0'),
  supersedes: null,
  ...overrides,
});

type Opts = {
  grade?: ReturnType<typeof grade> | null;
  scale?: { spec: unknown } | null;
  replay?: ReturnType<typeof mapping> | null;
  latest?: ReturnType<typeof mapping> | null;
  createError?: unknown;
};

function setup(opts: Opts = {}) {
  const scaleRow =
    opts.scale === null
      ? null
      : {
          id: SCALE_ID,
          version_no: 1,
          spec: (opts.scale ?? { spec: SCALE_SPEC }).spec,
          tenant_id: TENANT,
        };
  const tx = {
    result_mappings: {
      findFirst: jest.fn().mockResolvedValue(opts.latest ?? null),
      create: jest
        .fn()
        .mockImplementation(({ data }) =>
          opts.createError
            ? Promise.reject(opts.createError)
            : Promise.resolve({ id: 'map-new', ...data }),
        ),
    },
  };
  const prisma = {
    grades: {
      findFirst: jest.fn().mockImplementation(({ where }) => {
        expect(where.tenant_id).toBe(TENANT);
        expect(where.deleted_at).toBeNull();
        expect(where.withdrawn_at).toBeNull();
        return Promise.resolve(
          opts.grade === undefined ? grade('69.50') : opts.grade,
        );
      }),
    },
    grading_scale_versions: {
      findFirst: jest.fn().mockImplementation(({ where }) => {
        expect(where.tenant_id).toBe(TENANT);
        return Promise.resolve(scaleRow);
      }),
    },
    result_mappings: {
      findFirst: jest.fn().mockImplementation(({ where, orderBy }) => {
        expect(where.tenant_id).toBe(TENANT);
        if (orderBy) return Promise.resolve(opts.latest ?? null);
        return Promise.resolve(opts.replay ?? null);
      }),
      findMany: jest.fn().mockResolvedValue([]),
    },
    $transaction: jest.fn((fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  const scales = new GradingScaleVersionService(
    prisma as never,
    audit as never,
  );
  const service = new ResultMappingService(
    prisma as never,
    audit as never,
    scales,
  );
  return { service, prisma, tx, audit };
}

const dto = (overrides: Partial<ResultMappingDto> = {}): ResultMappingDto =>
  ({ intent_id: INTENT_A, ...overrides }) as ResultMappingDto;

const coded = (error: unknown) =>
  (error as UnprocessableEntityException).getResponse();

describe('FR-005 result mapping is derived from a verified result and the scale in force', () => {
  it('FR-005 maps a fractional verified result to its band with exact points and stores provenance', async () => {
    const { service, tx, audit } = setup();
    const row = await service.mapResult(TENANT, USER, GRADE, dto());
    expect(row).toMatchObject({ version_no: 1, label: 'F', supersedes: null });
    expect(tx.result_mappings.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: TENANT,
      grade_id: GRADE,
      scale_version_id: SCALE_ID,
      unit: 'percent',
      label: 'F',
      points: new Prisma.Decimal('0'),
      source_marks: new Prisma.Decimal('69.50'),
      source_max_marks: 100,
      rounding_applied: Prisma.JsonNull,
    });
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceType: 'ResultMapping',
        action: 'CREATE',
      }),
      { tx: expect.anything() },
    );
  });

  it('FR-005 places a mark on the inclusive endpoint into the band that owns it, once', async () => {
    const at = setup({ grade: grade('70') });
    const row = await at.service.mapResult(TENANT, USER, GRADE, dto());
    expect(row).toMatchObject({ label: 'C' });
    const below = setup({ grade: grade('69.99') });
    await expect(
      below.service.mapResult(TENANT, USER, GRADE, dto()),
    ).resolves.toMatchObject({
      label: 'F',
    });
  });

  it('FR-005 derives the percentage from marks over maximum marks (35 of 50 is 70, the C boundary)', async () => {
    const { service, tx } = setup({ grade: grade('35', 50) });
    await service.mapResult(TENANT, USER, GRADE, dto());
    expect(tx.result_mappings.create.mock.calls[0][0].data.label).toBe('C');
  });

  it('FR-005 refuses an unknown input unit with 422 GRADING.UNIT.UNKNOWN and writes nothing', async () => {
    const { service, tx } = setup({
      scale: { spec: { ...SCALE_SPEC, input_unit: 'points' } },
    });
    const error = await service
      .mapResult(TENANT, USER, GRADE, dto())
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(UnprocessableEntityException);
    expect(coded(error)).toMatchObject({ code: 'GRADING.UNIT.UNKNOWN' });
    expect(tx.result_mappings.create).not.toHaveBeenCalled();
  });

  it('FR-005 refuses a result that is not verified with 422 GRADING.RESULT.NOT_PUBLISHED', async () => {
    const { service, tx } = setup({
      grade: { ...grade('69.50'), verified_at: null },
    });
    const error = await service
      .mapResult(TENANT, USER, GRADE, dto())
      .catch((e: unknown) => e);
    expect(coded(error)).toMatchObject({
      code: 'GRADING.RESULT.NOT_PUBLISHED',
    });
    expect(tx.result_mappings.create).not.toHaveBeenCalled();
  });

  it('FR-005 answers a result of another tenant or a withdrawn result as not found', async () => {
    const { service, tx } = setup({ grade: null });
    await expect(
      service.mapResult(TENANT, USER, GRADE, dto()),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.result_mappings.create).not.toHaveBeenCalled();
  });

  it('FR-005 never infers a scale: no scale in force is 422 GRADING.SCALE.NOT_CONFIGURED', async () => {
    const { service, tx } = setup({ scale: null });
    const error = await service
      .mapResult(TENANT, USER, GRADE, dto())
      .catch((e: unknown) => e);
    expect(coded(error)).toMatchObject({
      code: 'GRADING.SCALE.NOT_CONFIGURED',
    });
    expect(tx.result_mappings.create).not.toHaveBeenCalled();
  });

  it('FR-005 route: POST maps and GET lists the mapping history for the tenant', async () => {
    const { service } = setup();
    const map = jest
      .spyOn(service, 'mapResult')
      .mockResolvedValue(mapping() as never);
    const list = jest
      .spyOn(service, 'listMappings')
      .mockResolvedValue([mapping()] as never);
    const controller = new ResultMappingController(service);
    const req = { user: { tenant_id: TENANT, sub: USER } };
    await controller.mapResult(GRADE, dto(), req as never);
    controller.listMappings(GRADE, req as never);
    expect(map).toHaveBeenCalledWith(TENANT, USER, GRADE, expect.any(Object));
    expect(list).toHaveBeenCalledWith(TENANT, GRADE);
  });
});

describe('FR-006 a stale scale or client value never overwrites; corrections append', () => {
  it('FR-006 a correction after the marks changed appends version 2 that supersedes version 1', async () => {
    const latest = mapping();
    const { service, tx, audit } = setup({ grade: grade('75'), latest });
    const row = await service.mapResult(
      TENANT,
      USER,
      GRADE,
      dto({ intent_id: INTENT_B }),
    );
    expect(row).toMatchObject({ version_no: 2 });
    expect(tx.result_mappings.create.mock.calls[0][0].data).toMatchObject({
      version_no: 2,
      supersedes: 'map-1',
      label: 'C',
    });
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        changes: expect.objectContaining({
          version_no: 2,
          supersedes: 'map-1',
        }),
      }),
      { tx: expect.anything() },
    );
  });

  it('FR-006 an unchanged result under the same scale returns the existing version and appends nothing', async () => {
    const latest = mapping();
    const { service, tx } = setup({ grade: grade('69.50'), latest });
    await expect(
      service.mapResult(TENANT, USER, GRADE, dto({ intent_id: INTENT_B })),
    ).resolves.toBe(latest);
    expect(tx.result_mappings.create).not.toHaveBeenCalled();
  });

  it('FR-006 a client-expected scale that is not the one in force is refused 409 and nothing is written', async () => {
    const { service, tx } = setup();
    const error = await service
      .mapResult(
        TENANT,
        USER,
        GRADE,
        dto({
          expected_scale_version_id: '22222222-2222-4222-8222-222222222222',
        }),
      )
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ConflictException);
    expect((error as ConflictException).getResponse()).toMatchObject({
      code: 'GRADING.SCALE.STALE',
      scale_version_id: SCALE_ID,
    });
    expect(tx.result_mappings.create).not.toHaveBeenCalled();
  });

  it('FR-006 the replayed intent returns the same mapping and a reused intent for another result is refused', async () => {
    const replay = mapping();
    const same = setup({ replay });
    await expect(
      same.service.mapResult(TENANT, USER, GRADE, dto()),
    ).resolves.toBe(replay);
    expect(same.tx.result_mappings.create).not.toHaveBeenCalled();
    const other = setup({
      replay: { ...replay, grade_id: '40000000-0000-4000-8000-000000000002' },
    });
    await expect(
      other.service.mapResult(TENANT, USER, GRADE, dto()),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('FR-006 a concurrent version race (P2002) is a conflict, not a silent overwrite', async () => {
    const p2002 = new Prisma.PrismaClientKnownRequestError('dup', {
      code: 'P2002',
      clientVersion: 'test',
    });
    const { service } = setup({ createError: p2002 });
    await expect(
      service.mapResult(TENANT, USER, GRADE, dto()),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('FR-006 a client cannot supply the input value, label or points: the whitelist rejects them', async () => {
    const forged = plainToInstance(ResultMappingDto, {
      intent_id: INTENT_A,
      label: 'A',
      points: '4',
    });
    const errors = await validate(forged, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    const names = errors.flatMap((e) => Object.keys(e.constraints ?? {}));
    expect(names.length).toBeGreaterThan(0);
    expect(errors.map((e) => e.property).sort()).toEqual(['label', 'points']);
  });
});

/**
 * US-90.3 (BP-BLUEPRINT-0581-AC-001, BP-BLUEPRINT-0581-001): row-named scenarios over
 * the same service route. Mapping provenance survives a later scale activation, an
 * unknown unit is refused, and drafts, stale scales and client values never overwrite
 * the source; a correction appends.
 */
describe('US-90.3 map published results to exact grade points with immutable scale provenance', () => {
  it('US-90.3 a fractional result maps under the approved scale and keeps provenance after the scale changes', async () => {
    const { service, tx } = setup();
    await service.mapResult(TENANT, USER, GRADE, dto());
    expect(tx.result_mappings.create.mock.calls[0][0].data).toMatchObject({
      scale_version_id: SCALE_ID,
      source_marks: new Prisma.Decimal('69.50'),
    });
    // Scale v2 is activated: the same intent replays the stored v1 mapping untouched.
    const afterChange = setup({
      replay: mapping({ scale_version_id: SCALE_ID }),
    });
    const replayed = await afterChange.service.mapResult(
      TENANT,
      USER,
      GRADE,
      dto(),
    );
    expect(replayed).toMatchObject({
      scale_version_id: SCALE_ID,
      label: 'F',
      version_no: 1,
    });
    expect(afterChange.tx.result_mappings.create).not.toHaveBeenCalled();
  });

  it('US-90.3 an unknown input unit is rejected and nothing is mapped', async () => {
    const { service, tx } = setup({
      scale: { spec: { ...SCALE_SPEC, input_unit: 'gpa_points' } },
    });
    const error = await service
      .mapResult(TENANT, USER, GRADE, dto())
      .catch((e: unknown) => e);
    expect(coded(error)).toMatchObject({ code: 'GRADING.UNIT.UNKNOWN' });
    expect(tx.result_mappings.create).not.toHaveBeenCalled();
  });

  it('US-90.3 a draft result, a stale scale and a client-supplied mapping never overwrite the source', async () => {
    const draft = setup({ grade: { ...grade('69.50'), verified_at: null } });
    await expect(
      draft.service.mapResult(TENANT, USER, GRADE, dto()),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(draft.tx.result_mappings.create).not.toHaveBeenCalled();

    const stale = setup();
    await expect(
      stale.service.mapResult(
        TENANT,
        USER,
        GRADE,
        dto({
          expected_scale_version_id: '22222222-2222-4222-8222-222222222222',
        }),
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(stale.tx.result_mappings.create).not.toHaveBeenCalled();

    const forged = plainToInstance(ResultMappingDto, {
      intent_id: INTENT_A,
      points: '4',
    });
    const errors = await validate(forged, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.map((e) => e.property)).toEqual(['points']);
  });

  it('US-90.3 a correction after the marks changed appends a new attributable version and keeps the original', async () => {
    const { service, tx, audit } = setup({
      latest: mapping({ version_no: 1, intent_id: INTENT_A }),
      grade: grade('75'),
    });
    const row = await service.mapResult(
      TENANT,
      USER,
      GRADE,
      dto({ intent_id: INTENT_B }),
    );
    expect(row).toMatchObject({ version_no: 2, label: 'C' });
    expect(tx.result_mappings.create.mock.calls[0][0].data).toMatchObject({
      version_no: 2,
      supersedes: 'map-1',
      created_by: USER,
    });
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceType: 'ResultMapping',
        action: 'CREATE',
      }),
      { tx: expect.anything() },
    );
  });
});

describe('BP-BLUEPRINT-0581-001 FR-005 mapping is derived by the server and never overwrites a registration row', () => {
  it('BP-BLUEPRINT-0581-001 FR-005 a declared rounding stage is recorded with the mapping and decides the band for 69.5', async () => {
    const rounded = {
      ...SCALE_SPEC,
      rounding: { stage: 'before_banding', places: 0, mode: 'half_up' },
      bands: [
        { ...SCALE_SPEC.bands[0], upper: '69', upper_inclusive: true },
        { ...SCALE_SPEC.bands[1], lower: '70' },
      ],
    };
    const { service, tx } = setup({ scale: { spec: rounded } });
    const row = await service.mapResult(TENANT, USER, GRADE, dto());
    expect(row).toMatchObject({ label: 'C' });
    const data = tx.result_mappings.create.mock.calls[0][0].data;
    expect(data.points).toEqual(new Prisma.Decimal('2'));
    expect(data.rounding_applied).not.toEqual(Prisma.JsonNull);
    expect(JSON.stringify(data.rounding_applied)).toContain('half_up');
  });

  it('BP-BLUEPRINT-0581-001 FR-005 the mapping is a separate append: the source grade row is only read, never updated', async () => {
    const { service, prisma, tx } = setup();
    await service.mapResult(TENANT, USER, GRADE, dto());
    expect(Object.keys(prisma.grades)).toEqual(['findFirst']);
    expect(prisma.grades.findFirst).toHaveBeenCalledTimes(1);
    expect(Object.keys(tx)).toEqual(['result_mappings']);
    expect(Object.keys(tx.result_mappings).sort()).toEqual([
      'create',
      'findFirst',
    ]);
  });

  it('BP-BLUEPRINT-0581-001 FR-005 a withdrawn or unpublished source is never mapped even when the client names the scale in force', async () => {
    const { service, tx } = setup({ grade: null });
    await expect(
      service.mapResult(
        TENANT,
        USER,
        GRADE,
        dto({ expected_scale_version_id: SCALE_ID }),
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.result_mappings.create).not.toHaveBeenCalled();
  });
});

describe('BP-BLUEPRINT-0581-001 FR-006 stale and client values never overwrite; corrections append', () => {
  it('BP-BLUEPRINT-0581-001 FR-006 a newly activated scale appends an attributable version 2 and the stored version 1 is never updated', async () => {
    const latest = mapping({
      scale_version_id: '33333333-3333-4333-8333-333333333333',
    });
    const { service, tx } = setup({ grade: grade('69.50'), latest });
    const row = await service.mapResult(
      TENANT,
      USER,
      GRADE,
      dto({ intent_id: INTENT_B }),
    );
    expect(row).toMatchObject({ version_no: 2 });
    expect(tx.result_mappings.create.mock.calls[0][0].data).toMatchObject({
      version_no: 2,
      supersedes: 'map-1',
      scale_version_id: SCALE_ID,
      created_by: USER,
    });
    expect(Object.keys(tx.result_mappings).sort()).toEqual([
      'create',
      'findFirst',
    ]);
  });

  it('BP-BLUEPRINT-0581-001 FR-006 a draft result cannot overwrite an existing mapping and the stored mapping stays latest', async () => {
    const { service, tx } = setup({
      grade: { ...grade('90'), verified_at: null },
      latest: mapping(),
    });
    const error = await service
      .mapResult(TENANT, USER, GRADE, dto({ intent_id: INTENT_B }))
      .catch((e: unknown) => e);
    expect(coded(error)).toMatchObject({
      code: 'GRADING.RESULT.NOT_PUBLISHED',
    });
    expect(tx.result_mappings.create).not.toHaveBeenCalled();
  });
});

describe('BP-BLUEPRINT-0581-001 US-90.3 mapping keeps scale provenance after the scale changes', () => {
  it('BP-BLUEPRINT-0581-001 US-90.3 a fractional result mapped under scale v1 is re-mapped under the changed scale as an appended version naming v1, and an unknown unit maps nothing', async () => {
    const v2Scale = {
      ...SCALE_SPEC,
      bands: [
        { ...SCALE_SPEC.bands[0], upper: '75' },
        { ...SCALE_SPEC.bands[1], lower: '75' },
      ],
    };
    // Stored v1 mapping: 70.50 mapped to C (2.00 points) under the earlier scale.
    const v1 = mapping({
      scale_version_id: '44444444-4444-4444-8444-444444444444',
      source_marks: new Prisma.Decimal('70.50'),
      source_percent: new Prisma.Decimal('70.5'),
      label: 'C',
      points: new Prisma.Decimal('2'),
    });
    const { service, tx } = setup({
      grade: grade('70.50'),
      scale: { spec: v2Scale },
      latest: v1,
    });
    const row = await service.mapResult(
      TENANT,
      USER,
      GRADE,
      dto({ intent_id: INTENT_B }),
    );
    expect(row).toMatchObject({ version_no: 2, label: 'F' });
    const data = tx.result_mappings.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      version_no: 2,
      supersedes: 'map-1',
      scale_version_id: SCALE_ID,
      tenant_id: TENANT,
      created_by: USER,
    });
    expect(data.points).toEqual(new Prisma.Decimal('0'));
    // The stored v1 mapping object is untouched: still C under its own scale version.
    expect(v1).toMatchObject({
      label: 'C',
      scale_version_id: '44444444-4444-4444-8444-444444444444',
    });
    expect(tx.result_mappings.create).toHaveBeenCalledTimes(1);

    const unknown = setup({
      scale: { spec: { ...SCALE_SPEC, input_unit: 'letter' } },
    });
    const error = await unknown.service
      .mapResult(TENANT, USER, GRADE, dto())
      .catch((e: unknown) => e);
    expect(coded(error)).toMatchObject({ code: 'GRADING.UNIT.UNKNOWN' });
    expect(unknown.tx.result_mappings.create).not.toHaveBeenCalled();
  });
});
