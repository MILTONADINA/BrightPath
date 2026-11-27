import { calculateLetterGrade, type GradeRange } from './grades-scale.helper';
import { Prisma } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  assertScaleActivatable,
  bandForInput,
  GradingScaleError,
  type GradingScaleSpec,
  type ScaleBandSpec,
} from './grading-scale-intervals.helper';
import { GradingScaleVersionService } from './grading-scale-version.service';
import { ActivateGradingScaleDto } from './dto/grading-scale-version.dto';

/**
 * A school RETIRES a band rather than deleting it (the setup wizard writes
 * `is_active: input.is_active ?? true` into grading_systems.grade_ranges), and
 * every other surface honours the flag: the Flutter model filters
 * `bands.where((b) => b.isActive)`, the portal's letterFromScale filters
 * `b.is_active !== false`, and getEffectiveScale publishes the flag per band.
 *
 * The backend read every band regardless — so the one place that actually
 * STAMPS the letter onto grades.letter_grade could award a band the school had
 * switched off, contradicting the ladder shown on the phone for the same marks.
 *
 * Convention under test (must match all four surfaces): ABSENT means ACTIVE;
 * only an explicit `false` retires a band.
 */
describe('calculateLetterGrade — retired (is_active: false) bands', () => {
  it('skips a deactivated band and awards the next active one down', () => {
    const ranges: GradeRange[] = [
      { grade: 'B', min_score: 80, is_active: false },
      { grade: 'C', min_score: 70 },
    ];
    expect(calculateLetterGrade(85, ranges)).toBe('C');
  });

  it('treats a band with NO is_active key as ACTIVE (pre-flag rows)', () => {
    const ranges: GradeRange[] = [
      { grade: 'B', min_score: 80 },
      { grade: 'C', min_score: 70 },
    ];
    expect(calculateLetterGrade(85, ranges)).toBe('B');
  });

  it('treats an explicit is_active: true as active', () => {
    const ranges: GradeRange[] = [
      { grade: 'B', min_score: 80, is_active: true },
      { grade: 'C', min_score: 70 },
    ];
    expect(calculateLetterGrade(85, ranges)).toBe('B');
  });

  it('honours the camelCase isActive alias', () => {
    const ranges: GradeRange[] = [
      { letter: 'A', minScore: 90, isActive: false },
      { letter: 'B', minScore: 80 },
    ];
    expect(calculateLetterGrade(95, ranges)).toBe('B');
  });

  it('excludes retired bands from the below-all-minima floor', () => {
    // 10% is under every configured minimum, so the floor applies — and the
    // floor must be the lowest ACTIVE band, not the retired bottom one.
    const ranges: GradeRange[] = [
      { grade: 'D', min_score: 60 },
      { grade: 'F', min_score: 0, is_active: false },
    ];
    expect(calculateLetterGrade(10, ranges)).toBe('D');
  });

  it('falls back to the default ladder when EVERY band is retired', () => {
    const ranges: GradeRange[] = [
      { grade: 'DIST', min_score: 80, is_active: false },
      { grade: 'PASS', min_score: 50, is_active: false },
    ];
    // Not 'DIST' — a switched-off letter must never be stamped on a grade.
    expect(calculateLetterGrade(95, ranges)).toBe('A');
    expect(calculateLetterGrade(30, ranges)).toBe('F');
  });

  it('still uses the default ladder with no scale configured', () => {
    expect(calculateLetterGrade(85, null)).toBe('B');
    expect(calculateLetterGrade(85, [])).toBe('B');
    expect(calculateLetterGrade(85)).toBe('B');
  });
});

/**
 * PRODUCT-D3 trace anchor, US-90.2 (BP-BLUEPRINT-0580-001). Every band endpoint,
 * and the representable values either side of it, maps to exactly one band exactly
 * as written. Activation refuses a gap or an overlap (naming the first failing
 * input) through the real GradingScaleVersionService before any write, and a
 * rounding step other than the declared before-banding stage is refused by the DTO.
 */
describe('grades scale active band', () => {
  const band = (
    label: string,
    lower: string,
    upper: string,
    points: string,
    upperInclusive = false,
  ): ScaleBandSpec => ({
    label,
    lower,
    upper,
    lower_inclusive: true,
    upper_inclusive: upperInclusive,
    points,
  });
  const SCALE: GradingScaleSpec = {
    input_unit: 'percent',
    resolution_places: 2,
    domain_min: '0',
    domain_max: '100',
    rounding: null,
    bands: [
      band('F', '0', '50', '0'),
      band('D', '50', '60', '1'),
      band('C', '60', '70', '2'),
      band('B', '70', '80', '3'),
      band('A', '80', '100', '4', true),
    ],
  };
  const expectedLabel = (value: Prisma.Decimal) =>
    SCALE.bands.find(
      (b) =>
        value.gte(b.lower) &&
        (b.upper_inclusive ? value.lte(b.upper) : value.lt(b.upper)),
    )?.label;

  function scaleService() {
    const created: unknown[] = [];
    const prisma = {
      grading_scale_versions: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
          const row = { id: `scale-${created.length + 1}`, ...data };
          created.push(row);
          return row;
        }),
      },
      $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(prisma)),
    };
    const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
    return {
      created,
      service: new GradingScaleVersionService(prisma as never, audit as never),
    };
  }
  const activatePlain = (spec: GradingScaleSpec): Record<string, unknown> => ({
    intent_id: 'f1b0a3d4-1c2e-4f5a-8b6c-7d8e9fa0b1c2',
    ...spec,
  });
  const activateDto = (spec: GradingScaleSpec) =>
    activatePlain(spec) as unknown as ActivateGradingScaleDto;

  it('BP-BLUEPRINT-0580-AC-001 accepts no gap overlap or implicit pre-rounding change at any grading band endpoint', async () => {
    // Every endpoint and its neighbours on the 0.01 grid map to exactly one band, unrounded.
    expect(() => assertScaleActivatable(SCALE)).not.toThrow();
    for (const b of SCALE.bands) {
      for (const endpoint of [b.lower, b.upper]) {
        const e = new Prisma.Decimal(endpoint);
        for (const value of [e.minus('0.01'), e, e.plus('0.01')]) {
          if (value.lt(0) || value.gt(100)) continue;
          const found = bandForInput(SCALE, {
            value: value.toFixed(),
            unit: 'percent',
          });
          expect(found.label).toBe(expectedLabel(value));
        }
      }
    }
    // 49.99 is never rounded up into D when the scale declares no rounding.
    expect(bandForInput(SCALE, { value: '49.99', unit: 'percent' }).label).toBe(
      'F',
    );
    expect(
      bandForInput(SCALE, { value: '49.995', unit: 'percent' }).label,
    ).toBe('F');

    // A gap and an overlap are refused with the first failing input named.
    const gap = {
      ...SCALE,
      bands: [band('F', '0', '50', '0'), band('A', '50.01', '100', '4', true)],
    };
    const overlap = {
      ...SCALE,
      bands: [
        band('F', '0', '50', '0', true),
        band('A', '50', '100', '4', true),
      ],
    };
    for (const [spec, code, first] of [
      [gap, 'GRADING.SCALE.GAP', '50'],
      [overlap, 'GRADING.SCALE.OVERLAP', '50'],
    ] as const) {
      let thrown: unknown;
      try {
        assertScaleActivatable(spec);
      } catch (error) {
        thrown = error;
      }
      expect(thrown).toBeInstanceOf(GradingScaleError);
      expect(thrown).toMatchObject({ code, firstFailingInput: first });

      const { service, created } = scaleService();
      await expect(
        service.activateVersion('tenant-A', 'registrar-1', activateDto(spec)),
      ).rejects.toMatchObject({ response: { code } });
      expect(created).toHaveLength(0);
    }

    // The complete scale activates as version 1.
    const ok = scaleService();
    await expect(
      ok.service.activateVersion('tenant-A', 'registrar-1', activateDto(SCALE)),
    ).resolves.toMatchObject({ version_no: 1 });

    // Rounding is only ever the declared before-banding stage; anything else is refused.
    const implicit = plainToInstance(ActivateGradingScaleDto, {
      ...activatePlain(SCALE),
      rounding: { stage: 'after_banding', places: 0, mode: 'half_up' },
    });
    const errors = await validate(implicit);
    expect(errors.map((e) => e.property)).toContain('rounding');
  });
});
