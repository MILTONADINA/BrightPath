import { Test, TestingModule } from '@nestjs/testing';
import { GradesGradingService } from './grades-grading.service';
import { GradesCrudService } from './grades-crud.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { calculateLetterGrade, GradeRange } from './grades-scale.helper';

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
