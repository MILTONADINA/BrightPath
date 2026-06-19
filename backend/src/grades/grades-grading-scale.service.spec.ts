import { Test, TestingModule } from '@nestjs/testing';
import { GradesGradingService } from './grades-grading.service';
import { GradesCrudService } from './grades-crud.service';
import { PrismaService } from '../prisma/prisma.service';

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
});
