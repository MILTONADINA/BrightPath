import { Test, TestingModule } from '@nestjs/testing';
import { GradesGradingService } from './grades-grading.service';
import { GradesCrudService } from './grades-crud.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  calculateLetterGrade,
  GradeRange,
  maxScalePoints,
  pointsForLetter,
} from './grades-scale.helper';
import { GradesGradingScaleService } from './grades-grading-scale.service';
import { TranscriptReadinessService } from './transcript-readiness.service';
import { letterToPoints } from './grades-academic.helper';
import { loadVersionedLetterScale } from './gpa-scale-points.helper';
import type { TranscriptOperation } from './transcript-authority-readiness.helper';

/**
 * Focused coverage for GradesGradingService.saveScaleSettings — verifies the
 * scale is upserted onto the tenant's `letter` grading_systems row using the
 * tenant id supplied by the caller (never the request body).
 */
describe('GradesGradingService.saveScaleSettings', () => {
  let service: GradesGradingService;

  const mockPrisma = {
    grading_systems: { upsert: jest.fn() },
  };
  const mockCrud = {} as unknown as GradesCrudService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GradesGradingService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: GradesCrudService, useValue: mockCrud },
        { provide: AuditService, useValue: { log: jest.fn() } },
      ],
    }).compile();
    service = module.get(GradesGradingService);
  });

  afterEach(() => jest.clearAllMocks());

  it('upserts the scale onto the tenant letter grading system', async () => {
    mockPrisma.grading_systems.upsert.mockResolvedValue({ id: 'gs-1' });
    const settings = [
      { grade: 'A', min_score: 80, max_score: 100, points: 4 },
      { grade: 'B', min_score: 60, max_score: 79, points: 3 },
    ];

    const result = await service.saveScaleSettings(settings, 't-1');

    expect(result).toEqual({ success: true });
    const arg = mockPrisma.grading_systems.upsert.mock.calls[0][0];
    expect(arg.where).toEqual({
      tenant_id_system_type: { tenant_id: 't-1', system_type: 'letter' },
    });
    expect(arg.create.tenant_id).toBe('t-1');
    expect(arg.create.system_type).toBe('letter');
    expect(Array.isArray(arg.create.grade_ranges)).toBe(true);
    expect(arg.create.grade_ranges).toHaveLength(2);
  });

  // Contract lock: saveScaleSettings persists snake_case (min_score/max_score/grade);
  // calculateLetterGrade must read that exact shape. Regression guard for the
  // key-drift bug where the reader looked for camelCase minScore only.
  it('round-trips persisted scale through calculateLetterGrade (snake_case contract)', async () => {
    mockPrisma.grading_systems.upsert.mockResolvedValue({ id: 'gs-1' });
    const settings = [
      { grade: 'A', min_score: 90, max_score: 100, points: 4 },
      { grade: 'B', min_score: 80, max_score: 89, points: 3 },
      { grade: 'C', min_score: 70, max_score: 79, points: 2 },
      { grade: 'F', min_score: 0, max_score: 69, points: 0 },
    ];

    await service.saveScaleSettings(settings, 't-1');
    const persisted = mockPrisma.grading_systems.upsert.mock.calls[0][0].create
      .grade_ranges as GradeRange[];

    // Feed the exact persisted array back into the reader — no key translation.
    expect(calculateLetterGrade(95, persisted)).toBe('A');
    expect(calculateLetterGrade(85, persisted)).toBe('B');
    expect(calculateLetterGrade(72, persisted)).toBe('C');
    expect(calculateLetterGrade(40, persisted)).toBe('F');
  });
});

describe('calculateLetterGrade — persisted snake_case shape', () => {
  const persisted: GradeRange[] = [
    { grade: 'A', min_score: 90, max_score: 100 },
    { grade: 'B', min_score: 80, max_score: 89 },
    { grade: 'C', min_score: 70, max_score: 79 },
    { grade: 'F', min_score: 0, max_score: 69 },
  ];

  it('maps each percentage to the correct band by min_score', () => {
    expect(calculateLetterGrade(100, persisted)).toBe('A');
    expect(calculateLetterGrade(90, persisted)).toBe('A');
    expect(calculateLetterGrade(89, persisted)).toBe('B');
    expect(calculateLetterGrade(70, persisted)).toBe('C');
    expect(calculateLetterGrade(0, persisted)).toBe('F');
  });

  it('sorts unordered snake_case ranges before matching', () => {
    const unordered: GradeRange[] = [
      { grade: 'C', min_score: 70 },
      { grade: 'A', min_score: 90 },
      { grade: 'B', min_score: 80 },
    ];
    expect(calculateLetterGrade(95, unordered)).toBe('A');
    expect(calculateLetterGrade(82, unordered)).toBe('B');
  });
});

/**
 * PRODUCT-D3 trace anchor, US-90.1 (BP-BLUEPRINT-0579-001). An institution that
 * configured no grading scale, GPA rule, issuer schema, disclosure policy or
 * transcript fee schedule gets no inferred authority: the legacy scale read is
 * empty, no letter carries points, no 4.0 maximum exists, and every transcript
 * operation (including fee and official transcript) is refused as not configured.
 */
describe('GradesGradingScaleService', () => {
  const ANCHOR_TENANT = 'tenant-unconfigured';
  const OPERATIONS: TranscriptOperation[] = [
    'grade_mapping',
    'gpa',
    'official_transcript',
    'fee',
  ];

  /** Every model answers "nothing stored" for this tenant. */
  function unconfiguredPrisma(): PrismaService {
    const model = {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
    };
    return new Proxy({}, { get: () => model }) as unknown as PrismaService;
  }

  it('BP-BLUEPRINT-0579-AC-001 infers no 4.0 scale fee or official transcript authority for an unconfigured institution', async () => {
    const prisma = unconfiguredPrisma();
    const scales = new GradesGradingScaleService(prisma);

    // No scale is invented: both the editor read and the effective ladder are empty.
    await expect(scales.getScale(ANCHOR_TENANT)).resolves.toEqual([]);
    await expect(
      scales.getEffectiveScale(ANCHOR_TENANT, null),
    ).resolves.toEqual([]);
    await expect(
      loadVersionedLetterScale(prisma, ANCHOR_TENANT),
    ).resolves.toBeNull();

    // No letter-to-points table and no 4.0 maximum exist without a configured scale.
    for (const letter of ['A', 'A-', 'B+', 'B', 'C', 'F']) {
      expect(pointsForLetter(null, letter)).toBeNull();
      expect(pointsForLetter([], letter)).toBeNull();
      expect(letterToPoints(letter, null)).toBeNull();
    }
    expect(maxScalePoints(null)).toBeNull();
    expect(maxScalePoints([])).toBeNull();

    // Every transcript operation is refused by name; nothing is ready by default.
    const readiness = new TranscriptReadinessService(prisma);
    for (const operation of OPERATIONS) {
      const answer = await readiness.readiness(ANCHOR_TENANT, operation);
      expect(answer).toMatchObject({ status: 'not_configured', operation });
      if (answer.status === 'not_configured') {
        expect(answer.missing.length).toBeGreaterThan(0);
      }
    }
    await expect(
      readiness.readiness(ANCHOR_TENANT, 'fee'),
    ).resolves.toMatchObject({ missing: ['fee_schedule'] });
    await expect(
      readiness.assertReady(ANCHOR_TENANT, 'official_transcript'),
    ).rejects.toMatchObject({
      response: {
        code: 'TRANSCRIPT.AUTHORITY.NOT_CONFIGURED',
        missing: expect.arrayContaining([
          'grading_scale',
          'gpa_rule',
          'issuer_schema',
          'disclosure_policy',
        ]),
      },
    });
    await expect(
      readiness.assertReady(ANCHOR_TENANT, 'fee'),
    ).rejects.toMatchObject({
      response: { code: 'TRANSCRIPT.AUTHORITY.NOT_CONFIGURED' },
    });
  });
});
