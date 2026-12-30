import { calculateGpaSummary, letterToPoints } from './grades-academic.helper';
import {
  maxScalePoints,
  pointsForLetter,
  type GradeRange,
} from './grades-scale.helper';
import { Prisma } from '@prisma/client';
import { ResultMappingService } from './result-mapping.service';
import { GradingScaleVersionService } from './grading-scale-version.service';
import type {
  GradingScaleSpec,
  ScaleBandSpec,
} from './grading-scale-intervals.helper';

/**
 * BrightPath serves 54 countries and the scale is tenant-configured: schools
 * persist their own `points` per band. GPA hard-coded the US 4.0 convention, so
 * a school on a 5.0 scale had A treated as 4 (understating every student) and
 * any label outside the US map — common in national systems — was dropped from
 * the average entirely. The standing bands were absolute too, so a 3.9 on a 5.0
 * scale (78%) was awarded president's list.
 */
describe('tenant-configured grade scales', () => {
  const FIVE_POINT: GradeRange[] = [
    { letter: 'A', points: 5 },
    { letter: 'B', points: 4 },
    { letter: 'C', points: 3 },
    { letter: 'D', points: 2 },
    { letter: 'E', points: 1 },
    { letter: 'F', points: 0 },
  ];

  describe('pointsForLetter', () => {
    it('reads the tenant points for a letter', () => {
      expect(pointsForLetter(FIVE_POINT, 'A')).toBe(5);
      expect(pointsForLetter(FIVE_POINT, 'B')).toBe(4);
    });

    it('matches case- and whitespace-insensitively', () => {
      expect(pointsForLetter(FIVE_POINT, ' a ')).toBe(5);
    });

    it('accepts the grade_points alias and the `grade` label field', () => {
      expect(pointsForLetter([{ grade: 'A1', grade_points: 9 }], 'A1')).toBe(9);
    });

    it('returns null for an unconfigured letter or empty scale', () => {
      expect(pointsForLetter(FIVE_POINT, 'Z')).toBeNull();
      expect(pointsForLetter([], 'A')).toBeNull();
      expect(pointsForLetter(null, 'A')).toBeNull();
    });

    it('ignores a band whose points are missing or non-finite', () => {
      expect(pointsForLetter([{ letter: 'A' }], 'A')).toBeNull();
      expect(
        pointsForLetter([{ letter: 'A', points: Number.NaN }], 'A'),
      ).toBeNull();
    });
  });

  describe('maxScalePoints', () => {
    it('returns the highest configured points', () => {
      expect(maxScalePoints(FIVE_POINT)).toBe(5);
    });

    it('returns null when nothing is configured', () => {
      expect(maxScalePoints(null)).toBeNull();
      expect(maxScalePoints([{ letter: 'A' }])).toBeNull();
    });
  });

  describe('letterToPoints', () => {
    it('REGRESSION: honours the tenant scale over the built-in 4.0 map', () => {
      expect(letterToPoints('A', FIVE_POINT)).toBe(5);
      expect(letterToPoints('B', FIVE_POINT)).toBe(4);
    });

    it('REGRESSION: scores a national label the US map does not know', () => {
      // Previously returned null, so the course was silently dropped from GPA.
      expect(letterToPoints('A1', [{ letter: 'A1', points: 9 }])).toBe(9);
    });

    it('FR-002: has no built-in 4.0 letter table when no scale is configured', () => {
      // The Blueprint table is a non-normative example (BP-BLUEPRINT-0579-001).
      expect(letterToPoints('A')).toBeNull();
      expect(letterToPoints('B-')).toBeNull();
      expect(letterToPoints('F')).toBeNull();
    });

    it('FR-002: an unknown label with no scale is still null, not zero', () => {
      // Scoring it 0 would drag the average down; excluding it is correct.
      expect(letterToPoints('A1')).toBeNull();
      expect(letterToPoints(null)).toBeNull();
    });

    it('FR-002: a band the scale omits is unmapped, not filled from a 4.0 table', () => {
      expect(letterToPoints('C', [{ letter: 'A', points: 5 }])).toBeNull();
    });
  });

  describe('calculateGpaSummary', () => {
    const rows = [
      { grade: 'A', credits_earned: 3, semester_id: 't1' },
      { grade: 'B', credits_earned: 1, semester_id: 't1' },
    ] as never;

    it('REGRESSION: computes GPA on the tenant scale', () => {
      // (5*3 + 4*1) / 4 = 4.75 on a 5.0 scale.
      expect(calculateGpaSummary(rows, 't1', FIVE_POINT).cumulativeGpa).toBe(
        4.75,
      );
    });

    it('FR-002: never computes a GPA from a 4.0 default when no scale is given', () => {
      // Every letter is unmapped without the tenant scale, so nothing counts.
      const summary = calculateGpaSummary(rows, 't1');
      expect(summary.totalCredits).toBe(0);
      expect(summary.cumulativeGpa).toBe(0);
    });
  });
});

/**
 * PRODUCT-D3 trace anchor, US-90.3 (BP-BLUEPRINT-0581-001). A verified result is
 * mapped through the real ResultMappingService under the scale version in force. When
 * the scale changes, re-mapping appends version 2 that supersedes version 1; the
 * version-1 row (marks, scale version, label, actor) is byte-for-byte unchanged and the
 * source grade is never rewritten. An input unit the scale does not declare is refused
 * by both the mapping and the band lookup, and nothing is written.
 */
describe('grades academic scale', () => {
  const ANCHOR_TENANT = 'tenant-A';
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
  const spec = (
    bands: ScaleBandSpec[],
    unit = 'percent',
  ): GradingScaleSpec => ({
    input_unit: unit,
    resolution_places: 2,
    domain_min: '0',
    domain_max: '100',
    rounding: null,
    bands,
  });
  const V1 = spec([
    band('F', '0', '50', '0'),
    band('C', '50', '70', '2'),
    band('B', '70', '80', '3'),
    band('A', '80', '100', '4', true),
  ]);
  const V2 = spec([
    band('F', '0', '60', '0'),
    band('C', '60', '75', '2'),
    band('A', '75', '100', '4', true),
  ]);

  function mappingEnv() {
    const table: Array<Record<string, any>> = [];
    let scale: { id: string; version_no: number; spec: GradingScaleSpec } = {
      id: 'scale-v1',
      version_no: 1,
      spec: V1,
    };
    const prisma: Record<string, any> = {
      grades: {
        findFirst: jest.fn().mockResolvedValue({
          marks_obtained: new Prisma.Decimal('72.5'),
          max_marks: 100,
          verified_at: new Date('2026-10-01T00:00:00.000Z'),
        }),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      result_mappings: {
        findFirst: jest.fn(async ({ where }: any) => {
          const rows = table.filter(
            (r) =>
              r.tenant_id === where.tenant_id &&
              (where.intent_id
                ? r.intent_id === where.intent_id
                : r.grade_id === where.grade_id),
          );
          return rows.sort((a, b) => b.version_no - a.version_no)[0] ?? null;
        }),
        create: jest.fn(async ({ data }: any) => {
          const created = { id: `map-${table.length + 1}`, ...data };
          table.push(created);
          return created;
        }),
      },
    };
    prisma.$transaction = jest.fn(async (fn: (tx: unknown) => unknown) =>
      fn(prisma),
    );
    const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
    const scales = { currentVersion: jest.fn(async () => scale) };
    const service = new ResultMappingService(
      prisma as never,
      audit as never,
      scales as never,
    );
    return {
      table,
      prisma,
      audit,
      service,
      setScale: (next: typeof scale) => {
        scale = next;
      },
    };
  }

  it('BP-BLUEPRINT-0581-AC-001 preserves mapping provenance across scale changes and rejects unknown input units', async () => {
    const env = mappingEnv();
    const first = await env.service.mapResult(
      ANCHOR_TENANT,
      'registrar-1',
      'grade-1',
      { intent_id: 'intent-1' } as never,
    );
    expect(first).toMatchObject({
      version_no: 1,
      label: 'B',
      unit: 'percent',
      scale_version_id: 'scale-v1',
      supersedes: null,
      created_by: 'registrar-1',
    });
    const firstSnapshot = JSON.stringify(env.table[0]);

    env.setScale({ id: 'scale-v2', version_no: 2, spec: V2 });
    const second = await env.service.mapResult(
      ANCHOR_TENANT,
      'registrar-2',
      'grade-1',
      { intent_id: 'intent-2' } as never,
    );
    expect(second).toMatchObject({
      version_no: 2,
      label: 'C',
      scale_version_id: 'scale-v2',
      supersedes: first.id,
      created_by: 'registrar-2',
    });
    // Version 1 keeps its original scale, label and actor; the source grade is untouched.
    expect(JSON.stringify(env.table[0])).toBe(firstSnapshot);
    expect(env.prisma.grades.update).not.toHaveBeenCalled();
    expect(env.prisma.grades.updateMany).not.toHaveBeenCalled();
    expect(env.audit.logAwait).toHaveBeenCalledTimes(2);

    // A scale over an undeclared unit is refused; nothing is appended.
    env.setScale({
      id: 'scale-v3',
      version_no: 3,
      spec: spec(V2.bands, 'points'),
    });
    await expect(
      env.service.mapResult(ANCHOR_TENANT, 'registrar-2', 'grade-1', {
        intent_id: 'intent-3',
      } as never),
    ).rejects.toMatchObject({ response: { code: 'GRADING.UNIT.UNKNOWN' } });
    expect(env.table).toHaveLength(2);

    // The band lookup refuses an unknown input unit on the version in force.
    const lookup = new GradingScaleVersionService(
      {
        grading_scale_versions: {
          findFirst: jest
            .fn()
            .mockResolvedValue({ id: 'scale-v1', version_no: 1, spec: V1 }),
        },
      } as never,
      { logAwait: jest.fn() } as never,
    );
    await expect(
      lookup.bandFor(ANCHOR_TENANT, { value: '72.5', unit: 'points' }),
    ).rejects.toMatchObject({ response: { code: 'GRADING.UNIT.UNKNOWN' } });
    await expect(
      lookup.bandFor(ANCHOR_TENANT, { value: '72.5', unit: 'percent' }),
    ).resolves.toMatchObject({
      version_no: 1,
      rounded_value: '72.5',
      band: { label: 'B' },
    });
  });
});
