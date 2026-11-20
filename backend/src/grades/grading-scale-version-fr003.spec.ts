import {
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { GradingScaleVersionService } from './grading-scale-version.service';
import { GradingScaleVersionController } from './grading-scale-version.controller';
import { ActivateGradingScaleDto } from './dto/grading-scale-version.dto';

/**
 * FR-003 (BP-BLUEPRINT-0580-001) / US-90.2: a grading scale is activated only when
 * it has no gap and no overlap for any representable input; a refused scale writes
 * nothing. Exercised through the service and the controller route.
 */

const INTENT = '7a9e1c3d-5b2f-4e8a-9c1d-2f3e4a5b6c7d';
const TENANT = 'tenant-A';
const USER = 'registrar-1';

const band = (
  label: string,
  lower: string,
  upper: string,
  lowerInc: boolean,
  upperInc: boolean,
  points: string,
) => ({
  label,
  lower,
  upper,
  lower_inclusive: lowerInc,
  upper_inclusive: upperInc,
  points,
});

// Whole-integer scale, endpoints exclusive above so 69 -> D, 70 -> C.
const WHOLE_OK = [
  band('F', '0', '69', true, true, '0'),
  band('C', '70', '100', true, true, '2'),
];

const dto = (
  overrides: Partial<ActivateGradingScaleDto> = {},
): ActivateGradingScaleDto =>
  ({
    intent_id: INTENT,
    input_unit: 'percent',
    resolution_places: 0,
    domain_min: '0',
    domain_max: '100',
    rounding: null,
    bands: WHOLE_OK,
    ...overrides,
  }) as ActivateGradingScaleDto;

/** The spec as persisted: the DTO without its idempotency key. */
const storedSpec = (): Record<string, unknown> => {
  const { intent_id: _intent, ...spec } = dto() as unknown as Record<
    string,
    unknown
  >;
  return spec;
};

function setup(
  opts: {
    latest?: { version_no: number } | null;
    replay?: { id?: string; spec: unknown } | null;
    current?: { version_no: number; spec: unknown } | null;
  } = {},
) {
  const tx = {
    grading_scale_versions: {
      findFirst: jest.fn().mockResolvedValue(opts.latest ?? null),
      create: jest
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({ id: 'scale-1', ...data }),
        ),
    },
  };
  const prisma = {
    grading_scale_versions: {
      findFirst: jest.fn().mockImplementation(({ where, orderBy }) => {
        if (where.intent_id) return Promise.resolve(opts.replay ?? null);
        if (orderBy) return Promise.resolve(opts.current ?? null);
        return Promise.resolve(null);
      }),
    },
    $transaction: jest.fn((fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  const service = new GradingScaleVersionService(
    prisma as never,
    audit as never,
  );
  return { service, prisma, tx, audit };
}

const coded = (error: unknown) =>
  (error as UnprocessableEntityException).getResponse();

describe('FR-003 grading scale activation refuses gaps and overlaps', () => {
  it('FR-003 activates a complete scale as version 1 with audit in the same transaction', async () => {
    const { service, tx, audit } = setup();
    const row = await service.activateVersion(TENANT, USER, dto());
    expect(row).toMatchObject({
      version_no: 1,
      tenant_id: TENANT,
      created_by: USER,
    });
    expect(tx.grading_scale_versions.create).toHaveBeenCalledTimes(1);
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: TENANT,
        action: 'CREATE',
        resourceType: 'GradingScaleVersion',
      }),
      { tx: expect.anything() },
    );
  });

  it('FR-003 refuses a gap with 422 GRADING.SCALE.GAP naming the first failing input and writes nothing', async () => {
    const { service, tx, audit } = setup();
    const gap = dto({
      bands: [
        band('F', '0', '69', true, true, '0'),
        band('C', '71', '100', true, true, '2'),
      ],
    });
    const error = await service
      .activateVersion(TENANT, USER, gap)
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(UnprocessableEntityException);
    expect(coded(error)).toMatchObject({
      code: 'GRADING.SCALE.GAP',
      first_failing_input: '70',
    });
    expect(tx.grading_scale_versions.create).not.toHaveBeenCalled();
    expect(audit.logAwait).not.toHaveBeenCalled();
  });

  it('FR-003 refuses an overlap with 422 GRADING.SCALE.OVERLAP and writes nothing', async () => {
    const { service, tx } = setup();
    const overlap = dto({
      bands: [
        band('F', '0', '70', true, true, '0'),
        band('C', '70', '100', true, true, '2'),
      ],
    });
    const error = await service
      .activateVersion(TENANT, USER, overlap)
      .catch((e: unknown) => e);
    expect(coded(error)).toMatchObject({
      code: 'GRADING.SCALE.OVERLAP',
      first_failing_input: '70',
    });
    expect(tx.grading_scale_versions.create).not.toHaveBeenCalled();
  });

  it('FR-003 refuses a fractional input as a gap when the whole-integer scale declares no rounding', async () => {
    const { service } = setup({
      current: { version_no: 1, spec: storedSpec() },
    });
    const error = await service
      .bandFor(TENANT, { value: '69.5', unit: 'percent' })
      .catch((e: unknown) => e);
    expect(coded(error)).toMatchObject({
      code: 'GRADING.SCALE.GAP',
      first_failing_input: '69.5',
    });
  });

  it('FR-003 maps 69.5 once under a declared half-up rounding stage and records the rounded value', async () => {
    const withRounding = dto({
      rounding: { stage: 'before_banding', places: 0, mode: 'half_up' },
    });
    const { service } = setup({
      current: { version_no: 2, spec: withRounding as unknown },
    });
    const answer = await service.bandFor(TENANT, {
      value: '69.5',
      unit: 'percent',
    });
    expect(answer.rounded_value).toBe('70');
    expect(answer.band.label).toBe('C');
    expect(answer.version_no).toBe(2);
  });

  it('FR-003 refuses an input whose unit is not the scale unit', async () => {
    const { service } = setup({
      current: { version_no: 1, spec: storedSpec() },
    });
    const error = await service
      .bandFor(TENANT, { value: '75', unit: 'points' })
      .catch((e: unknown) => e);
    expect(coded(error)).toMatchObject({ code: 'GRADING.UNIT.UNKNOWN' });
  });

  it('FR-003 answers GRADING.SCALE.NOT_CONFIGURED when no scale is in force (no inferred scale)', async () => {
    const { service } = setup({ current: null });
    const error = await service
      .bandFor(TENANT, { value: '75', unit: 'percent' })
      .catch((e: unknown) => e);
    expect(coded(error)).toMatchObject({
      code: 'GRADING.SCALE.NOT_CONFIGURED',
    });
  });

  it('FR-003 replays the same intent without a second version and refuses reuse for a different scale', async () => {
    const stored = { replay: { id: 'scale-1', spec: storedSpec() } };
    const same = setup(stored);
    const replayed = await same.service.activateVersion(TENANT, USER, dto());
    expect(replayed).toMatchObject({ id: 'scale-1' });
    expect(same.tx.grading_scale_versions.create).not.toHaveBeenCalled();

    const other = setup(stored);
    await expect(
      other.service.activateVersion(TENANT, USER, dto({ domain_max: '99' })),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('FR-003 replay compares a jsonb-reordered stored spec as the same scale', async () => {
    const reordered = Object.fromEntries(
      Object.entries(storedSpec()).reverse(),
    );
    const { service, tx } = setup({
      replay: { id: 'scale-1', spec: reordered },
    });
    await expect(
      service.activateVersion(TENANT, USER, dto()),
    ).resolves.toMatchObject({ id: 'scale-1' });
    expect(tx.grading_scale_versions.create).not.toHaveBeenCalled();
  });

  it('FR-003 maps a concurrent duplicate version (P2002) to a conflict', async () => {
    const p2002 = new Prisma.PrismaClientKnownRequestError('dup', {
      code: 'P2002',
      clientVersion: 'test',
    });
    const { service, prisma } = setup();
    prisma.$transaction.mockRejectedValueOnce(p2002);
    await expect(
      service.activateVersion(TENANT, USER, dto()),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('FR-003 route: POST activates and GET current reads for the authenticated tenant', async () => {
    const { service } = setup();
    const activate = jest
      .spyOn(service, 'activateVersion')
      .mockResolvedValue({ version_no: 1 } as never);
    const current = jest
      .spyOn(service, 'currentVersion')
      .mockResolvedValue({ version_no: 1 } as never);
    const controller = new GradingScaleVersionController(service);
    const req = { user: { tenant_id: TENANT, sub: USER } };
    await controller.activateVersion(dto(), req as never);
    controller.currentVersion(req as never);
    expect(activate).toHaveBeenCalledWith(TENANT, USER, expect.any(Object));
    expect(current).toHaveBeenCalledWith(TENANT);
  });
});

describe('BP-BLUEPRINT-0580-001 FR-003 complete non-overlapping intervals over the declared unit', () => {
  const decimal = (bands: ReturnType<typeof band>[]) =>
    dto({ resolution_places: 2, bands });

  it('BP-BLUEPRINT-0580-001 FR-003 refuses a scale that leaves the top of the declared domain uncovered', async () => {
    const { service, tx } = setup();
    const error = await service
      .activateVersion(
        TENANT,
        USER,
        dto({
          bands: [
            band('F', '0', '69', true, true, '0'),
            band('C', '70', '99', true, true, '2'),
          ],
        }),
      )
      .catch((e: unknown) => e);
    expect(coded(error)).toMatchObject({
      code: 'GRADING.SCALE.GAP',
      first_failing_input: '100',
    });
    expect(tx.grading_scale_versions.create).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0580-001 FR-003 refuses a shared inclusive endpoint on a decimal scale and accepts the same cut made exclusive', async () => {
    const { service, tx } = setup();
    const shared = await service
      .activateVersion(
        TENANT,
        USER,
        decimal([
          band('F', '0', '69.99', true, true, '0'),
          band('C', '69.99', '100', true, true, '2'),
        ]),
      )
      .catch((e: unknown) => e);
    expect(coded(shared)).toMatchObject({ code: 'GRADING.SCALE.OVERLAP' });
    expect(tx.grading_scale_versions.create).not.toHaveBeenCalled();

    const exclusive = await service.activateVersion(
      TENANT,
      USER,
      decimal([
        band('F', '0', '69.99', true, false, '0'),
        band('C', '69.99', '100', true, true, '2'),
      ]),
    );
    expect(exclusive.version_no).toBe(1);
    expect(tx.grading_scale_versions.create).toHaveBeenCalledTimes(1);
  });

  it('BP-BLUEPRINT-0580-001 FR-003 refuses both-exclusive endpoints, which leave the cut value itself uncovered', async () => {
    const { service, tx } = setup();
    const error = await service
      .activateVersion(
        TENANT,
        USER,
        decimal([
          band('F', '0', '70', true, false, '0'),
          band('C', '70', '100', false, true, '2'),
        ]),
      )
      .catch((e: unknown) => e);
    expect(coded(error)).toMatchObject({
      code: 'GRADING.SCALE.GAP',
      first_failing_input: '70',
    });
    expect(tx.grading_scale_versions.create).not.toHaveBeenCalled();
  });
});
