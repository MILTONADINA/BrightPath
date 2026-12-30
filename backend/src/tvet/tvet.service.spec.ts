// Feature 62 anchor imports (FR-006 BP-BLUEPRINT-0498-001; D3).
import { expectRefusal } from '../auth/refusal-proof.spec-helper';
import { ForbiddenException } from '@nestjs/common';
import * as rules62 from '../institution-rules/institution-rules.spec-fixture';
import {
  assertCompetencyUsableForNewAssessment,
  competencyInRecordedVersion,
} from '../institution-rules/institution-rules-decision.helper';
import {
  storedCompetencies,
  storedResultTerms,
} from '../institution-rules/institution-rules-shapes.helper';
import { unitCertificationClaim } from './tvet-certification-claim.helper';
import { Test, TestingModule } from '@nestjs/testing';
import { TvetService } from './tvet.service';
import { TvetCompetencyService } from './tvet-competency.service';
import { TvetAssessmentsService } from './tvet-assessments.service';
import { TvetAttachmentsService } from './tvet-attachments.service';
import { TvetLogbookService } from './tvet-logbook.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

describe('TvetService', () => {
  let service: TvetService;

  const mockPrismaService = {
    competency_units: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
    },
    competency_assessments: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
      groupBy: jest.fn(),
    },
    placement_starts: { findFirst: jest.fn(), create: jest.fn() },
    placement_approvals: { findFirst: jest.fn(), create: jest.fn() },
    placement_conflict_declarations: {
      findFirst: jest.fn(),
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn(),
    },
    placement_plan_obligations: { findFirst: jest.fn() },
    student_program_enrollments: { findFirst: jest.fn() },
    placement_requirements: { findFirst: jest.fn().mockResolvedValue(null) },
    industry_attachments: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      count: jest.fn(),
    },
    // R46: the ongoing filter resolves the tenant-local day (startOfTenantLocalDay
    // → resolveTenantTimezone → tenants.findUnique); mock it (UTC fallback).
    tenants: { findUnique: jest.fn() },
    attachment_logbooks: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
    trade_departments: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    industry_partners: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    attachment_placements: {
      count: jest.fn(),
    },
    tvet_placement_record_versions: {
      count: jest.fn().mockResolvedValue(0),
    },
    programs: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
    },
    students: {
      count: jest.fn(),
      findFirst: jest.fn(),
    },
    student_program_enrollments: {
      findFirst: jest.fn(),
    },
    user_roles: {
      findMany: jest.fn(),
    },
    tvet_unit_instructor_assignments: {
      findFirst: jest.fn(),
    },
    staff: {
      count: jest.fn(),
      findFirst: jest.fn(),
    },
    // deleteCompetencyUnit holds SELECT ... FOR UPDATE on the unit across the
    // assessment count and the delete: the live FK is still ON DELETE CASCADE
    // (w006 is unapplied), so an assessment committed in between would otherwise
    // be hard-wiped with its student results.
    $queryRaw: jest.fn().mockResolvedValue([{ id: 'unit-1' }]),
    $executeRaw: jest.fn().mockResolvedValue(1),
    $transaction: jest.fn((arg: unknown) =>
      typeof arg === 'function'
        ? (arg as (tx: unknown) => unknown)(mockPrismaService)
        : Promise.all(arg as Promise<unknown>[]),
    ),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TvetService,
        TvetCompetencyService,
        TvetAssessmentsService,
        TvetAttachmentsService,
        TvetLogbookService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
        {
          provide: AuditService,
          useValue: { logAwait: jest.fn().mockResolvedValue(undefined) },
        },
      ],
    }).compile();

    service = module.get<TvetService>(TvetService);
    mockPrismaService.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);
    mockPrismaService.staff.findFirst.mockResolvedValue(null);
    mockPrismaService.students.findFirst.mockResolvedValue({
      id: 's1',
      organization_id: 'org-1',
    });
    mockPrismaService.programs.findFirst.mockResolvedValue({
      id: 'p1',
      organization_id: 'org-1',
    });
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // FR-014 / FR-009 (feature-91): legacy in-place unit and assessment writes
  // are refused before any domain read or write, whatever the caller.
  const UNIT_REFUSED = {
    status: 409,
    code: 'COMPETENCY.UNIT_VERSION_CONFLICT',
  };
  const OUTCOME_REFUSED = { status: 409, code: 'COMPETENCY.OUTCOME_IMMUTABLE' };
  const expectNoDomainAccess = () => {
    for (const model of [
      'competency_units',
      'competency_assessments',
      'programs',
      'students',
      'tvet_unit_instructor_assignments',
    ] as const) {
      for (const fn of Object.values(mockPrismaService[model])) {
        expect(fn).not.toHaveBeenCalled();
      }
    }
    expect(mockPrismaService.$queryRaw).not.toHaveBeenCalled();
    expect(mockPrismaService.$transaction).not.toHaveBeenCalled();
  };
  const expectUnitRefused = async (call: Promise<unknown>) => {
    await expect(call).rejects.toMatchObject(UNIT_REFUSED);
    expectNoDomainAccess();
  };
  const expectOutcomeRefused = async (call: Promise<unknown>) => {
    await expect(call).rejects.toMatchObject(OUTCOME_REFUSED);
    expectNoDomainAccess();
  };

  describe('findAllCompetencyUnits', () => {
    it('should return all competency units for a tenant', async () => {
      const mockUnits = [
        { id: '1', unit_title: 'Unit 1', unit_code: 'U001' },
        { id: '2', unit_title: 'Unit 2', unit_code: 'U002' },
      ];
      mockPrismaService.competency_units.findMany.mockResolvedValue(mockUnits);

      const result = await service.findAllCompetencyUnits('tenant-1');

      expect(result.data).not.toHaveLength(0);
      expect(result.data).toHaveLength(2);
      expect(result.meta).toEqual({
        limit: 100,
        hasMore: false,
        nextCursor: null,
      });
      expect(mockPrismaService.competency_units.findMany).toHaveBeenCalled();
    });
  });

  // ===== COMPETENCY UNITS =====

  describe('createCompetencyUnit', () => {
    it('should create a competency unit after validating the program FK', async () => {
      const data = {
        tenant_id: 't1',
        unit_title: 'Wiring',
        unit_code: 'EI101',
        program_id: 'p1',
      };
      // Program belongs to the caller's tenant — guard passes.
      mockPrismaService.programs.findFirst.mockResolvedValue({ id: 'p1' });
      mockPrismaService.competency_units.create.mockResolvedValue({
        id: 'cu1',
        ...data,
      });

      const result = await service.createCompetencyUnit(data as any);

      expect(result.id).toBe('cu1');
      // R19-01: the program is validated tenant-scoped BEFORE the write.
      expect(mockPrismaService.programs.findFirst).toHaveBeenCalledWith({
        where: { id: 'p1', tenant_id: 't1' },
        select: { id: true },
      });
      expect(mockPrismaService.competency_units.create).toHaveBeenCalledWith({
        data,
      });
    });

    it('R19-01: throws NotFound and never writes when program_id belongs to another tenant', async () => {
      const data = {
        tenant_id: 'tenant-a',
        unit_title: 'Wiring',
        unit_code: 'EI101',
        // A program id that only exists in tenant-b — the tenant-scoped guard
        // resolves to null.
        program_id: 'foreign-program',
      };
      mockPrismaService.programs.findFirst.mockResolvedValue(null);

      await expect(service.createCompetencyUnit(data as any)).rejects.toThrow(
        'Program not found',
      );

      expect(mockPrismaService.programs.findFirst).toHaveBeenCalledWith({
        where: { id: 'foreign-program', tenant_id: 'tenant-a' },
        select: { id: true },
      });
      // The cross-tenant FK is never stamped into a tenant-a row.
      expect(mockPrismaService.competency_units.create).not.toHaveBeenCalled();
    });

    it('R19-01: rejects the impossible schema shape when program_id is omitted', async () => {
      const data = {
        tenant_id: 't1',
        unit_title: 'General Unit',
        unit_code: 'GEN1',
      };
      mockPrismaService.programs.findFirst.mockResolvedValue(null);

      await expect(service.createCompetencyUnit(data as any)).rejects.toThrow(
        'Program not found',
      );
      expect(mockPrismaService.competency_units.create).not.toHaveBeenCalled();
    });
  });

  describe('findAllCompetencyUnits', () => {
    it('should filter by programId', async () => {
      mockPrismaService.competency_units.findMany.mockResolvedValue([]);

      await service.findAllCompetencyUnits('t1', { programId: 'p1' });

      const call = mockPrismaService.competency_units.findMany.mock.calls[0][0];
      expect(call.where.program_id).toBe('p1');
    });

    it('should filter by level (parsed as int)', async () => {
      mockPrismaService.competency_units.findMany.mockResolvedValue([]);

      await service.findAllCompetencyUnits('t1', { level: '3' });

      const call = mockPrismaService.competency_units.findMany.mock.calls[0][0];
      expect(call.where.level).toBe(3);
    });

    it('should drop a non-numeric level instead of passing NaN to Prisma', async () => {
      mockPrismaService.competency_units.findMany.mockResolvedValue([]);

      await service.findAllCompetencyUnits('t1', { level: 'abc' });

      const call = mockPrismaService.competency_units.findMany.mock.calls[0][0];
      expect(call.where.level).toBeUndefined();
    });

    it('should filter by search term using OR', async () => {
      mockPrismaService.competency_units.findMany.mockResolvedValue([]);

      await service.findAllCompetencyUnits('t1', { search: 'wiring' });

      const call = mockPrismaService.competency_units.findMany.mock.calls[0][0];
      expect(call.where.OR).toHaveLength(3);
    });
  });

  describe('findCompetencyUnitById', () => {
    it('should return unit when found', async () => {
      mockPrismaService.competency_units.findFirst.mockResolvedValue({
        id: 'cu1',
        unit_title: 'Wiring',
      });

      const result = await service.findCompetencyUnitById('cu1', 't1');

      expect(result.unit_title).toBe('Wiring');
    });

    it('should throw NotFoundException when not found', async () => {
      mockPrismaService.competency_units.findFirst.mockResolvedValue(null);

      await expect(
        service.findCompetencyUnitById('nonexistent', 't1'),
      ).rejects.toThrow('Competency unit not found');
    });
  });

  describe('updateCompetencyUnit', () => {
    it('refuses an in-place unit update (409) before any read or write', async () => {
      mockPrismaService.competency_units.findFirst.mockResolvedValue({
        id: 'cu1',
      });
      await expectUnitRefused(
        service.updateCompetencyUnit('cu1', 't1', {
          unit_title: 'Updated',
        } as never),
      );
    });

    it('refuses identically when the unit does not exist (no existence oracle)', async () => {
      mockPrismaService.competency_units.findFirst.mockResolvedValue(null);
      await expectUnitRefused(
        service.updateCompetencyUnit('nonexistent', 't1', {} as any),
      );
    });

    it('R75-01: an in-tenant program_id re-point is refused, never written in place', async () => {
      mockPrismaService.competency_units.findFirst.mockResolvedValue({
        id: 'cu1',
      });
      mockPrismaService.programs.findFirst.mockResolvedValue({ id: 'p2' });
      await expectUnitRefused(
        service.updateCompetencyUnit('cu1', 't1', {
          program_id: 'p2',
        } as never),
      );
    });

    it('R75-01: a foreign program_id is refused and never stamped into the unit', async () => {
      mockPrismaService.competency_units.findFirst.mockResolvedValue({
        id: 'cu1',
      });
      mockPrismaService.programs.findFirst.mockResolvedValue(null);
      await expectUnitRefused(
        service.updateCompetencyUnit('cu1', 'tenant-a', {
          program_id: 'foreign-program',
        } as any),
      );
    });

    it('R75-01: a patch without program_id is refused the same way', async () => {
      await expectUnitRefused(
        service.updateCompetencyUnit('cu1', 't1', {
          unit_title: 'Updated',
        } as never),
      );
    });
  });

  describe('deleteCompetencyUnit', () => {
    it('refuses an in-place unit delete (409) before any read or write', async () => {
      mockPrismaService.competency_units.findFirst.mockResolvedValue({
        id: 'cu1',
      });
      mockPrismaService.competency_assessments.count.mockResolvedValue(0);
      await expectUnitRefused(service.deleteCompetencyUnit('cu1', 't1'));
    });

    it('refuses identically when the unit does not exist (no existence oracle)', async () => {
      mockPrismaService.competency_units.findFirst.mockResolvedValue(null);
      await expectUnitRefused(
        service.deleteCompetencyUnit('nonexistent', 't1'),
      );
    });

    // R28-sib: student competency assessment results are never cascade-wiped.
    it('refuses when student assessments reference the unit (no count, no delete)', async () => {
      mockPrismaService.competency_units.findFirst.mockResolvedValue({
        id: 'cu1',
      });
      mockPrismaService.competency_assessments.count.mockResolvedValue(4);
      await expectUnitRefused(service.deleteCompetencyUnit('cu1', 't1'));
    });

    it('refuses before the row lock, so a racing assessment commit cannot be wiped', async () => {
      await expectUnitRefused(service.deleteCompetencyUnit('cu1', 't1'));
      expect(mockPrismaService.$executeRaw).not.toHaveBeenCalled();
    });
  });

  // ===== COMPETENCY ASSESSMENTS =====

  describe('createCompetencyAssessment', () => {
    // R13-01: every create exercises three tenant-ownership guards before the
    // write. Default them to owned so the overall_result branches below run; the
    // dedicated 404 cases override each guard individually.
    const seedOwnedFks = () => {
      mockPrismaService.students.findFirst.mockResolvedValue({
        id: 's1',
        organization_id: 'org-1',
      });
      mockPrismaService.competency_units.findFirst.mockResolvedValue({
        id: 'cu1',
        program_id: 'program-1',
        programs: { organization_id: 'org-1' },
      });
      mockPrismaService.student_program_enrollments.findFirst.mockResolvedValue(
        {
          id: 'en1',
          student_id: 's1',
          program_id: 'program-1',
          programs: { organization_id: 'org-1' },
        },
      );
      // No prior duplicate by default so the create path runs (idempotency).
      mockPrismaService.competency_assessments.findFirst.mockResolvedValue(
        null,
      );
    };

    const validInput = {
      tenant_id: 't1',
      student_id: 's1',
      unit_id: 'cu1',
      enrollment_id: 'en1',
      assessor_id: 'a1',
    };

    // FR-008 / BR-03: the legacy path composes no rule, so two recorded
    // components never yield a hard-coded AND result; the write is refused
    // toward the attempt route before any read.
    it.each([
      ['both components competent', 'competent', 'competent'],
      ['theory not yet competent', 'not_yet_competent', 'competent'],
      ['practical not yet competent', 'competent', 'not_yet_competent'],
    ])(
      'refuses a two-component legacy result (%s) with 422 and no write',
      async (_label, theory, practical) => {
        seedOwnedFks();
        await expect(
          service.createCompetencyAssessment({
            ...validInput,
            theory_result: theory,
            practical_result: practical,
          } as never),
        ).rejects.toMatchObject({
          status: 422,
          code: 'COMPETENCY.COMPONENT_NOT_IN_RULE',
        });
        expect(mockPrismaService.students.findFirst).not.toHaveBeenCalled();
        expect(
          mockPrismaService.competency_assessments.create,
        ).not.toHaveBeenCalled();
      },
    );

    it('stores pending (never a derived result) when exactly one component is recorded', async () => {
      seedOwnedFks();
      mockPrismaService.competency_assessments.create.mockResolvedValue({
        id: 'ca1',
      });

      await service.createCompetencyAssessment({
        ...validInput,
        theory_result: 'competent',
      } as any);

      const call =
        mockPrismaService.competency_assessments.create.mock.calls[0][0];
      expect(call.data.overall_result).toBe('pending');
    });

    it('stores unassessed when no component is recorded', async () => {
      seedOwnedFks();
      mockPrismaService.competency_assessments.create.mockResolvedValue({
        id: 'ca1',
      });

      await service.createCompetencyAssessment(validInput as never);

      const call =
        mockPrismaService.competency_assessments.create.mock.calls[0][0];
      expect(call.data.overall_result).toBe('unassessed');
    });

    // R13-01 cross-tenant FK-on-create guards (mirror createAttachment R8-21).
    it('rejects a student_id outside the caller tenant (404) and does not create', async () => {
      seedOwnedFks();
      mockPrismaService.students.findFirst.mockResolvedValue(null);

      await expect(
        service.createCompetencyAssessment(validInput as any),
      ).rejects.toThrow(/Student .* not found/);

      expect(mockPrismaService.students.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 's1', tenant_id: 't1', deleted_at: null },
          select: { id: true, organization_id: true },
        }),
      );
      expect(
        mockPrismaService.competency_assessments.create,
      ).not.toHaveBeenCalled();
    });

    it('rejects a unit_id outside the caller tenant (404) and does not create', async () => {
      seedOwnedFks();
      mockPrismaService.competency_units.findFirst.mockResolvedValue(null);

      await expect(
        service.createCompetencyAssessment(validInput as any),
      ).rejects.toThrow(/Competency unit .* not found/);

      expect(mockPrismaService.competency_units.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'cu1', tenant_id: 't1' },
        }),
      );
      expect(
        mockPrismaService.competency_assessments.create,
      ).not.toHaveBeenCalled();
    });

    it('rejects an enrollment_id outside the caller tenant (404) and does not create', async () => {
      seedOwnedFks();
      mockPrismaService.student_program_enrollments.findFirst.mockResolvedValue(
        null,
      );

      await expect(
        service.createCompetencyAssessment(validInput as any),
      ).rejects.toThrow(/Enrollment .* not found/);

      expect(
        mockPrismaService.student_program_enrollments.findFirst,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ id: 'en1', tenant_id: 't1' }),
        }),
      );
      expect(
        mockPrismaService.competency_assessments.create,
      ).not.toHaveBeenCalled();
    });

    it('normalises a YYYY-MM-DD assessment_date string to a Date for the @db.Date column', async () => {
      seedOwnedFks();
      mockPrismaService.competency_assessments.create.mockResolvedValue({
        id: 'ca1',
      });

      await service.createCompetencyAssessment({
        ...validInput,
        assessment_date: '2026-03-15',
      } as any);

      const call =
        mockPrismaService.competency_assessments.create.mock.calls[0][0];
      expect(call.data.assessment_date).toBeInstanceOf(Date);
      expect((call.data.assessment_date as Date).toISOString()).toBe(
        '2026-03-15T00:00:00.000Z',
      );
    });

    // IDEMPOTENCY (R78-style): a duplicate graded result on the natural key
    // must return the prior assessment, NOT create a second row (which would
    // inflate the attempt count / progress percentage).
    it('returns the existing assessment on a duplicate (no double-create)', async () => {
      seedOwnedFks();
      mockPrismaService.competency_assessments.findFirst.mockResolvedValue({
        id: 'ca-prior',
        overall_result: 'competent',
      });

      const result = await service.createCompetencyAssessment({
        ...validInput,
        assessment_date: '2026-03-15',
        attempt_number: 1,
        theory_result: 'competent',
      } as any);

      expect((result as { id: string }).id).toBe('ca-prior');
      expect(mockPrismaService.$transaction).toHaveBeenCalledWith(
        expect.any(Function),
      );
      // The dedup lookup must key on the normalised @db.Date and attempt_number.
      const dedupArgs =
        mockPrismaService.competency_assessments.findFirst.mock.calls[0][0];
      expect(dedupArgs.where.attempt_number).toBe(1);
      expect(dedupArgs.where.assessment_date).toBeInstanceOf(Date);
      expect(
        mockPrismaService.competency_assessments.create,
      ).not.toHaveBeenCalled();
    });

    it('lets an instructor create a tagged assessment for their assigned trainee', async () => {
      seedOwnedFks();
      mockPrismaService.tvet_unit_instructor_assignments.findFirst.mockResolvedValue(
        { id: 'assignment-tagged-own' },
      );
      mockPrismaService.competency_assessments.create.mockResolvedValue({
        id: 'assessment-tagged-assigned-trainee',
      });

      const result = await service.createCompetencyAssessment(
        validInput as any,
        { userId: 'a1', roles: ['instructor'] },
      );

      expect(result).toEqual({ id: 'assessment-tagged-assigned-trainee' });
      expect(
        mockPrismaService.tvet_unit_instructor_assignments.findFirst,
      ).toHaveBeenCalledWith({
        where: {
          tenant_id: 't1',
          competency_unit_id: 'cu1',
          instructor_id: 'a1',
          is_active: true,
        },
        select: { id: true },
      });
    });

    it('forbids an instructor creating an assessment outside their assignment', async () => {
      seedOwnedFks();
      mockPrismaService.tvet_unit_instructor_assignments.findFirst.mockResolvedValue(
        null,
      );

      await expect(
        service.createCompetencyAssessment(validInput as any, {
          userId: 'a1',
          roles: ['instructor'],
        }),
      ).rejects.toThrow(
        'You can only assess trainees in your assigned competency units',
      );
      expect(
        mockPrismaService.competency_assessments.create,
      ).not.toHaveBeenCalled();
    });

    it('preserves teacher create access when the TVET assignment is active', async () => {
      seedOwnedFks();
      mockPrismaService.tvet_unit_instructor_assignments.findFirst.mockResolvedValue(
        { id: 'teacher-assignment-tagged' },
      );
      mockPrismaService.competency_assessments.create.mockResolvedValue({
        id: 'assessment-tagged-existing-teacher',
      });

      const result = await service.createCompetencyAssessment(
        validInput as any,
        { userId: 'a1', roles: ['teacher'] },
      );

      expect(result).toEqual({ id: 'assessment-tagged-existing-teacher' });
      expect(
        mockPrismaService.tvet_unit_instructor_assignments.findFirst,
      ).toHaveBeenCalled();
    });
  });

  describe('findCompetencyAssessments', () => {
    it('should return assessments for tenant', async () => {
      mockPrismaService.competency_assessments.findMany.mockResolvedValue([
        { id: 'ca1' },
      ]);

      const result = await service.findCompetencyAssessments('t1');

      expect(result).toHaveLength(1);
    });

    it('should apply all filters', async () => {
      mockPrismaService.competency_assessments.findMany.mockResolvedValue([]);

      const fromDate = new Date('2026-01-01');
      const toDate = new Date('2026-12-31');
      await service.findCompetencyAssessments('t1', {
        studentId: 's1',
        unitId: 'cu1',
        assessorId: 'a1',
        result: 'competent',
        fromDate,
        toDate,
      });

      const call =
        mockPrismaService.competency_assessments.findMany.mock.calls[0][0];
      expect(call.where.student_id).toBe('s1');
      expect(call.where.unit_id).toBe('cu1');
      expect(call.where.assessor_id).toBe('a1');
      expect(call.where.overall_result).toBe('competent');
      expect(call.where.assessment_date.gte).toEqual(fromDate);
      expect(call.where.assessment_date.lte).toEqual(toDate);
    });
  });

  describe('updateCompetencyAssessment', () => {
    it('refuses an in-place result change (409) instead of recalculating', async () => {
      mockPrismaService.competency_assessments.findFirst.mockResolvedValue({
        id: 'ca1',
        theory_result: 'not_yet_competent',
        practical_result: 'competent',
      });
      await expectOutcomeRefused(
        service.updateCompetencyAssessment(
          'ca1',
          { theory_result: 'competent' } as never,
          't1',
        ),
      );
    });

    it('refuses without a tenant before any read', async () => {
      await expectOutcomeRefused(
        service.updateCompetencyAssessment('ca1', {} as any, ''),
      );
    });

    it('refuses identically when the assessment does not exist (no existence oracle)', async () => {
      mockPrismaService.competency_assessments.findFirst.mockResolvedValue(
        null,
      );
      await expectOutcomeRefused(
        service.updateCompetencyAssessment(
          'nonexistent',
          { theory_result: 'competent' } as any,
          't1',
        ),
      );
    });

    it('refuses a feedback/date-only edit too (attempts are never overwritten)', async () => {
      await expectOutcomeRefused(
        service.updateCompetencyAssessment(
          'ca1',
          { feedback: 'great work', assessment_date: '2026-03-15' } as never,
          't1',
        ),
      );
    });
  });

  describe('updateCompetencyAssessment — object-level assessor auth', () => {
    it.each([
      [
        'a non-privileged teacher on a peer-assessed result',
        'teacher-OTHER',
        ['teacher'],
      ],
      ['the assessor on their own result', 'teacher-OWNER', ['teacher']],
      ['a privileged role (HOD)', 'hod-user', ['hod']],
      [
        'an instructor with an active unit assignment',
        'staff-tagged-own',
        ['instructor'],
      ],
    ])(
      'refuses %s before any assignment lookup or write',
      async (_label, userId, roles) => {
        mockPrismaService.competency_assessments.findFirst.mockResolvedValue({
          id: 'ca1',
          assessor_id: 'teacher-OWNER',
          unit_id: 'cu1',
        });
        mockPrismaService.tvet_unit_instructor_assignments.findFirst.mockResolvedValue(
          { id: 'assignment-tagged-active' },
        );
        await expectOutcomeRefused(
          service.updateCompetencyAssessment(
            'ca1',
            { feedback: 'must-not-persist' } as never,
            't1',
            { userId, roles },
          ),
        );
      },
    );

    it('refuses an instructor after assignment removal', async () => {
      mockPrismaService.tvet_unit_instructor_assignments.findFirst.mockResolvedValue(
        null,
      );
      await expectOutcomeRefused(
        service.updateCompetencyAssessment(
          'assessment-tagged-former-assignment',
          { feedback: 'must-not-persist' } as any,
          't1',
          { userId: 'staff-tagged-own', roles: ['instructor'] },
        ),
      );
    });
  });

  describe('deleteCompetencyAssessment', () => {
    it('refuses an in-place delete (409) before any read or write', async () => {
      mockPrismaService.competency_assessments.findFirst.mockResolvedValue({
        id: 'ca1',
      });
      await expectOutcomeRefused(
        service.deleteCompetencyAssessment('ca1', 't1'),
      );
    });

    it('refuses without a tenant before any read', async () => {
      await expectOutcomeRefused(service.deleteCompetencyAssessment('ca1', ''));
    });

    it('refuses identically when the assessment does not exist (no existence oracle)', async () => {
      mockPrismaService.competency_assessments.findFirst.mockResolvedValue(
        null,
      );
      await expectOutcomeRefused(
        service.deleteCompetencyAssessment('nonexistent', 't1'),
      );
    });
  });

  // ===== INDUSTRY ATTACHMENTS =====

  describe('createAttachment', () => {
    it('should create an industry attachment', async () => {
      // R8-21 tenant guard: the body student_id is FK-validated against the
      // caller tenant before the create, so the student must resolve in-tenant.
      mockPrismaService.students.findFirst.mockResolvedValue({ id: 's1' });
      mockPrismaService.industry_attachments.create.mockResolvedValue({
        id: 'ia1',
      });

      const result = await service.createAttachment({
        tenant_id: 't1',
        student_id: 's1',
      } as any);

      expect(result.id).toBe('ia1');
      expect(mockPrismaService.students.findFirst).toHaveBeenCalledWith({
        where: { id: 's1', tenant_id: 't1', deleted_at: null },
        select: { id: true },
      });
    });

    it('404s when the student belongs to another tenant', async () => {
      mockPrismaService.students.findFirst.mockResolvedValue(null);

      await expect(
        service.createAttachment({
          tenant_id: 't1',
          student_id: 'foreign',
        } as any),
      ).rejects.toThrow(/not found/);
      expect(
        mockPrismaService.industry_attachments.create,
      ).not.toHaveBeenCalled();
    });
  });

  describe('findAttachments', () => {
    it('should return attachments for tenant', async () => {
      mockPrismaService.industry_attachments.findMany.mockResolvedValue([
        { id: 'ia1' },
      ]);

      const result = await service.findAttachments('t1');

      expect(result).toHaveLength(1);
    });

    it('should filter by studentId', async () => {
      mockPrismaService.industry_attachments.findMany.mockResolvedValue([]);

      await service.findAttachments('t1', { studentId: 's1' });

      const call =
        mockPrismaService.industry_attachments.findMany.mock.calls[0][0];
      expect(call.where.student_id).toBe('s1');
    });

    it('should filter by status', async () => {
      mockPrismaService.industry_attachments.findMany.mockResolvedValue([]);

      await service.findAttachments('t1', { status: 'ongoing' });

      const call =
        mockPrismaService.industry_attachments.findMany.mock.calls[0][0];
      expect(call.where.status).toBe('ongoing');
    });

    it('should filter upcoming attachments', async () => {
      mockPrismaService.industry_attachments.findMany.mockResolvedValue([]);

      await service.findAttachments('t1', { upcoming: true });

      const call =
        mockPrismaService.industry_attachments.findMany.mock.calls[0][0];
      expect(call.where.start_date).toBeDefined();
      expect(call.where.status).toEqual({ in: ['pending', 'approved'] });
    });

    it('should filter ongoing attachments', async () => {
      mockPrismaService.industry_attachments.findMany.mockResolvedValue([]);

      await service.findAttachments('t1', { ongoing: true });

      const call =
        mockPrismaService.industry_attachments.findMany.mock.calls[0][0];
      expect(call.where.status).toBe('ongoing');
    });
  });

  describe('findAttachmentById', () => {
    it('should return attachment when found', async () => {
      mockPrismaService.industry_attachments.findFirst.mockResolvedValue({
        id: 'ia1',
        status: 'pending',
      });

      const result = await service.findAttachmentById('ia1', 't1');

      expect(result.id).toBe('ia1');
    });

    it('should throw NotFoundException when not found', async () => {
      mockPrismaService.industry_attachments.findFirst.mockResolvedValue(null);

      await expect(
        service.findAttachmentById('nonexistent', 't1'),
      ).rejects.toThrow('Attachment not found');
    });
  });

  describe('updateAttachment', () => {
    it('should update an attachment', async () => {
      mockPrismaService.industry_attachments.findFirst.mockResolvedValue({
        id: 'ia1',
      });
      mockPrismaService.industry_attachments.update.mockResolvedValue({
        id: 'ia1',
        status: 'approved',
      });

      const result = await service.updateAttachment('ia1', 't1', {
        status: 'approved',
      } as any);

      expect(result.status).toBe('approved');
    });
  });

  describe('approveAttachment', () => {
    const APPROVE_INPUT = {
      intent_id: 'intent-approve-01',
      base_version: 1,
      reason: 'Site and plan evidence reviewed',
    };

    it('should approve a pending attachment as one recorded decision (FR-003/FR-004)', async () => {
      // Replay lookup (none), row read, then the re-read after the commit.
      mockPrismaService.placement_approvals.findFirst.mockResolvedValue(null);
      mockPrismaService.industry_attachments.findFirst
        .mockResolvedValueOnce({
          id: 'ia1',
          status: 'pending',
          proposed_by: 'proposer-1',
          placement_version: 1,
          enrollment_id: 'enr-1',
          site_partner_id: null,
          requirement_version: null,
        })
        .mockResolvedValueOnce({ id: 'ia1', status: 'approved' });
      mockPrismaService.industry_attachments.updateMany.mockResolvedValue({
        count: 1,
      });
      mockPrismaService.placement_approvals.create.mockResolvedValue({
        id: 'dec-1',
      });

      const result = (await service.approveAttachment(
        'ia1',
        't1',
        'approver-1',
        APPROVE_INPUT,
      )) as { approval: { id: string }; attachment: { status: string } };

      expect(result.approval.id).toBe('dec-1');
      expect(result.attachment.status).toBe('approved');
      const claim =
        mockPrismaService.industry_attachments.updateMany.mock.calls[0][0];
      expect(claim.where).toEqual({
        id: 'ia1',
        tenant_id: 't1',
        status: 'pending',
        placement_version: 1,
      });
    });

    it('should throw ConflictException when not pending', async () => {
      mockPrismaService.placement_approvals.findFirst.mockResolvedValue(null);
      // The row exists in-tenant but is no longer pending: 409, not 404.
      mockPrismaService.industry_attachments.findFirst.mockResolvedValue({
        id: 'ia1',
        status: 'approved',
        proposed_by: 'proposer-1',
        placement_version: 1,
        enrollment_id: 'enr-1',
        site_partner_id: null,
        requirement_version: null,
      });

      await expect(
        service.approveAttachment('ia1', 't1', 'approver-1', APPROVE_INPUT),
      ).rejects.toThrow('Attachment is not pending approval');
      expect(
        mockPrismaService.industry_attachments.updateMany,
      ).not.toHaveBeenCalled();
    });
  });

  describe('startAttachment', () => {
    const START_INPUT = { intent_id: 'intent-start-01' };
    const OBLIGATIONS = {
      id: 'ob-1',
      version: 1,
      duration_days: 90,
      attendance_min_percent: 80,
      log_frequency_days: 7,
      min_evidence_items: 2,
      evidence_obligations: [],
    };

    it('should start an approved attachment (FR-005: immutable start bound to the plan obligations)', async () => {
      mockPrismaService.placement_starts.findFirst.mockResolvedValue(null);
      mockPrismaService.industry_attachments.findFirst.mockResolvedValue({
        id: 'ia1',
        status: 'approved',
        placement_version: 2,
        enrollment_id: 'enr-1',
        site_partner_id: null,
        requirement_version: null,
      });
      mockPrismaService.placement_approvals.findFirst.mockResolvedValue({
        id: 'appr-1',
      });
      mockPrismaService.placement_plan_obligations.findFirst.mockResolvedValue(
        OBLIGATIONS,
      );
      mockPrismaService.industry_attachments.updateMany.mockResolvedValue({
        count: 1,
      });
      mockPrismaService.placement_starts.create.mockResolvedValue({
        id: 'start-1',
        duration_days: 90,
      });

      const result = (await service.startAttachment(
        'ia1',
        't1',
        'actor-1',
        START_INPUT,
      )) as { id: string; duration_days: number };

      expect(result.id).toBe('start-1');
      const claim =
        mockPrismaService.industry_attachments.updateMany.mock.calls[0][0];
      expect(claim.where).toEqual({
        id: 'ia1',
        tenant_id: 't1',
        status: 'approved',
        placement_version: 2,
      });
      expect(claim.data.status).toBe('ongoing');
      expect(
        mockPrismaService.placement_starts.create.mock.calls[0][0].data,
      ).toEqual(
        expect.objectContaining({
          placement_id: 'ia1',
          approval_id: 'appr-1',
          obligations_id: 'ob-1',
          duration_days: 90,
          started_by: 'actor-1',
        }),
      );
    });

    it('should throw ConflictException when not approved', async () => {
      mockPrismaService.placement_starts.findFirst.mockResolvedValue(null);
      mockPrismaService.industry_attachments.findFirst.mockResolvedValue({
        id: 'ia1',
        status: 'pending',
        placement_version: 1,
      });

      await expect(
        service.startAttachment('ia1', 't1', 'actor-1', START_INPUT),
      ).rejects.toThrow('Attachment must be approved first');
      expect(
        mockPrismaService.industry_attachments.updateMany,
      ).not.toHaveBeenCalled();
    });
  });

  describe('completeAttachment', () => {
    it('FR-012 refuses completion by score and writes neither a status nor a final score', () => {
      expect.assertions(3);
      try {
        service.completeAttachment();
      } catch (err) {
        expect(err).toMatchObject({
          code: 'PLACEMENT.OUTCOME.REQUIRED',
          response: {
            details: { replacement: 'POST /tvet/attachments/:id/outcomes' },
          },
        });
      }
      expect(
        mockPrismaService.industry_attachments.updateMany,
      ).not.toHaveBeenCalled();
      expect(
        mockPrismaService.industry_attachments.update,
      ).not.toHaveBeenCalled();
    });
  });

  // ===== LOGBOOK ENTRIES =====

  // Staff caller context — isStudentOnlyCaller is false so the R62 self-check
  // bypasses and the existing happy-paths exercise the core logic.
  const staffOwner = (tenantId = 't1') => ({
    userId: 'u-staff',
    userRoles: ['admin'],
    tenantId,
  });

  describe('addLogbookEntry', () => {
    it('should create a logbook entry', async () => {
      mockPrismaService.industry_attachments.findFirst.mockResolvedValue({
        id: 'ia1',
      });
      mockPrismaService.attachment_logbooks.create.mockResolvedValue({
        id: 'lb1',
      });

      const result = await service.addLogbookEntry(
        { attachment_id: 'ia1', tenant_id: 't1' } as any,
        staffOwner(),
      );

      expect(result.id).toBe('lb1');
    });
  });

  describe('findLogbookEntries', () => {
    it('should return logbook entries for an attachment', async () => {
      mockPrismaService.attachment_logbooks.findMany.mockResolvedValue([
        { id: 'lb1' },
        { id: 'lb2' },
      ]);

      const result = await service.findLogbookEntries('ia1', 't1');

      expect(result).toHaveLength(2);
    });
  });

  describe('updateLogbookEntry', () => {
    it('should update a logbook entry', async () => {
      // FR-017 (feature-92): the edit checks the entry's placement is open.
      mockPrismaService.attachment_logbooks.findFirst.mockResolvedValue({
        id: 'lb1',
        attachment_id: 'att-1',
      });
      mockPrismaService.industry_attachments.findFirst.mockResolvedValue({
        status: 'active',
      });
      mockPrismaService.attachment_logbooks.update.mockResolvedValue({
        id: 'lb1',
        activities: 'Updated',
      });

      const result = await service.updateLogbookEntry(
        'lb1',
        { activities: 'Updated' } as any,
        staffOwner(),
      );

      expect(result.activities).toBe('Updated');
    });

    it('should throw ForbiddenException when no tenantId', async () => {
      await expect(
        service.updateLogbookEntry('lb1', {} as any, staffOwner('')),
      ).rejects.toThrow('Tenant context required');
    });

    it('should throw NotFoundException when entry not found', async () => {
      mockPrismaService.attachment_logbooks.findFirst.mockResolvedValue(null);

      await expect(
        service.updateLogbookEntry('nonexistent', {} as any, staffOwner()),
      ).rejects.toThrow('Logbook entry not found');
    });
  });

  describe('approveLogbookEntry', () => {
    it('should approve a logbook entry', async () => {
      (mockPrismaService.attachment_logbooks as any).findFirst = jest
        .fn()
        .mockResolvedValue({ id: 'lb1' });
      mockPrismaService.attachment_logbooks.update.mockResolvedValue({
        id: 'lb1',
        supervisor_comments: 'Approved by approver-1',
      });

      const result = await service.approveLogbookEntry(
        'lb1',
        'approver-1',
        't1',
      );

      expect(result.supervisor_comments).toBe('Approved by approver-1');
    });

    it('should throw ForbiddenException when no tenantId', async () => {
      await expect(
        service.approveLogbookEntry('lb1', 'approver-1', ''),
      ).rejects.toThrow('Tenant context required');
    });

    it('should throw NotFoundException when entry not found', async () => {
      (mockPrismaService.attachment_logbooks as any).findFirst = jest
        .fn()
        .mockResolvedValue(null);

      await expect(
        service.approveLogbookEntry('nonexistent', 'approver-1', 't1'),
      ).rejects.toThrow('Logbook entry not found');
    });
  });

  // ===== STUDENT COMPETENCY PROGRESS =====

  describe('getStudentCompetencyProgress', () => {
    it('should calculate progress correctly', async () => {
      mockPrismaService.competency_units.findMany.mockResolvedValue([
        {
          id: 'cu1',
          unit_title: 'Unit 1',
          competency_assessments: [{ overall_result: 'competent' }],
          _count: { competency_assessments: 1 },
        },
        {
          id: 'cu2',
          unit_title: 'Unit 2',
          competency_assessments: [{ overall_result: 'not_yet_competent' }],
          _count: { competency_assessments: 1 },
        },
        {
          id: 'cu3',
          unit_title: 'Unit 3',
          competency_assessments: [],
          _count: { competency_assessments: 0 },
        },
      ]);
      // Summary now comes from DB-side aggregates over the FULL set, not the
      // capped findMany page: count() for the denominator, $queryRaw for the
      // per-unit latest-result buckets.
      mockPrismaService.competency_units.count.mockResolvedValue(3);
      mockPrismaService.$queryRaw.mockResolvedValue([
        { awarded: 1n, not_awarded: 1n, assessed: 2n },
      ]);

      const result = await service.getStudentCompetencyProgress('s1', 't1');

      expect(result.summary.totalUnits).toBe(3);
      expect(result.summary.competentUnits).toBe(1);
      expect(result.summary.progressPercentage).toBe(33);
      expect(result.summary.notYetCompetent).toBe(1);
      expect(result.summary.notAssessed).toBe(1);
      expect(result.summary.uncertifiedUnits).toBe(0);
      expect(result.progress).toHaveLength(3);
      // FR-007: a legacy overall_result with no bound rule decision is not a
      // certification claim.
      expect(result.progress.map((p) => p.status)).toEqual([
        'uncertified',
        'uncertified',
        'not_assessed',
      ]);
    });

    it('reports the FULL unit total, not the capped progress page', async () => {
      // Regression lock (R33): a program with >200 competency units used to
      // truncate the denominator at allUnits.length (findMany take:200), so
      // totalUnits maxed out at 200 and progressPercentage was inflated. The
      // summary must instead reflect the DB-side count over the full set.
      const cappedPage = Array.from({ length: 200 }, (_, i) => ({
        id: `cu${i}`,
        unit_title: `Unit ${i}`,
        competency_assessments: [],
        _count: { competency_assessments: 0 },
      }));
      mockPrismaService.competency_units.findMany
        .mockResolvedValueOnce(cappedPage)
        .mockResolvedValueOnce([]);
      // Full population is 350 units; 175 competent DB-side.
      mockPrismaService.competency_units.count.mockResolvedValue(350);
      mockPrismaService.$queryRaw.mockResolvedValue([
        { awarded: 175n, not_awarded: 25n, assessed: 200n },
      ]);

      const result = await service.getStudentCompetencyProgress('s1', 't1');

      // Not 200 (the capped page length).
      expect(result.summary.totalUnits).toBe(350);
      expect(result.summary.competentUnits).toBe(175);
      expect(result.summary.notYetCompetent).toBe(25);
      expect(result.summary.notAssessed).toBe(150); // 350 - 200 assessed
      expect(result.summary.progressPercentage).toBe(50); // 175/350
      // The denominator never came from the findMany page.
      expect(mockPrismaService.competency_units.count).toHaveBeenCalled();
      expect(mockPrismaService.$queryRaw).toHaveBeenCalled();
    });

    it('INV-TRUTH-004 exhausts unit pages and joins assessment state before paging', async () => {
      const firstPage = Array.from({ length: 200 }, (_, index) => ({
        id: `unit-${index}`,
        unit_title: `Unit ${index}`,
        competency_assessments: [],
        _count: { competency_assessments: 0 },
      }));
      mockPrismaService.competency_units.findMany.mockImplementation(
        async (args) =>
          args.cursor
            ? [
                {
                  id: 'unit-after-cap',
                  unit_title: 'Late Unit',
                  // FR-007: 'competent' status comes only from a decision
                  // bound to an exact certification rule version.
                  competency_assessments: [
                    {
                      id: 'late-assessment',
                      overall_result: 'competent',
                      certification_rule_version_id: 'rule-v1',
                      certification_organization_id: 'school-a',
                      certification_outcome: 'awarded',
                      certification_result_term: 'certified',
                    },
                  ],
                  _count: { competency_assessments: 1 },
                },
              ]
            : firstPage,
      );
      mockPrismaService.competency_assessments.findMany.mockResolvedValue(
        Array.from({ length: 500 }, (_, index) => ({
          unit_id: `unit-${index % 200}`,
          overall_result: 'not_yet_competent',
        })),
      );
      mockPrismaService.competency_units.count.mockResolvedValue(201);
      mockPrismaService.$queryRaw.mockResolvedValue([
        { awarded: 1n, not_awarded: 0n, assessed: 1n },
      ]);

      const result = await service.getStudentCompetencyProgress('s1', 't1');

      expect(result.progress).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            unit: expect.objectContaining({ id: 'unit-after-cap' }),
            status: 'competent',
            attemptCount: 1,
          }),
        ]),
      );
      expect(
        mockPrismaService.competency_units.findMany.mock.calls[0][0].include
          .competency_assessments.where,
      ).toEqual({ tenant_id: 't1', student_id: 's1' });
    });

    it('should filter by programId', async () => {
      mockPrismaService.competency_assessments.findMany.mockResolvedValue([]);
      mockPrismaService.competency_units.findMany.mockResolvedValue([]);
      mockPrismaService.competency_units.count.mockResolvedValue(0);
      mockPrismaService.$queryRaw.mockResolvedValue([]);

      await service.getStudentCompetencyProgress('s1', 't1', 'p1');

      const unitCall =
        mockPrismaService.competency_units.findMany.mock.calls[0][0];
      expect(unitCall.where.program_id).toBe('p1');
      expect(unitCall.include.competency_assessments.where).toEqual({
        tenant_id: 't1',
        student_id: 's1',
      });
      // The full-set denominator count is program-scoped too.
      const countCall =
        mockPrismaService.competency_units.count.mock.calls[0][0];
      expect(countCall.where).toEqual({ tenant_id: 't1', program_id: 'p1' });
    });

    it('should return 0 progress when no units', async () => {
      mockPrismaService.competency_assessments.findMany.mockResolvedValue([]);
      mockPrismaService.competency_units.findMany.mockResolvedValue([]);
      mockPrismaService.competency_units.count.mockResolvedValue(0);
      mockPrismaService.$queryRaw.mockResolvedValue([]);

      const result = await service.getStudentCompetencyProgress('s1', 't1');

      expect(result.summary.progressPercentage).toBe(0);
    });
  });

  describe('gradeAttachment', () => {
    it('FR-011 refuses the retired two-score average and writes nothing', () => {
      expect.assertions(3);
      try {
        service.gradeAttachment();
      } catch (err) {
        expect(err).toMatchObject({
          code: 'PLACEMENT.SCHEMA.MISMATCH',
          response: {
            details: { replacement: 'POST /tvet/attachments/:id/assessments' },
          },
        });
      }
      expect(
        mockPrismaService.industry_attachments.updateMany,
      ).not.toHaveBeenCalled();
      expect(
        mockPrismaService.industry_attachments.update,
      ).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // Branch coverage: findCompetencyAssessments — date range filters
  // =========================================================================
  describe('findCompetencyAssessments — date filters', () => {
    it('should filter by fromDate only', async () => {
      mockPrismaService.competency_assessments.findMany.mockResolvedValue([]);

      await service.findCompetencyAssessments('t1', {
        fromDate: new Date('2026-01-01'),
      });

      expect(
        mockPrismaService.competency_assessments.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            assessment_date: expect.objectContaining({ gte: expect.any(Date) }),
          }),
        }),
      );
    });

    it('should filter by toDate only', async () => {
      mockPrismaService.competency_assessments.findMany.mockResolvedValue([]);

      await service.findCompetencyAssessments('t1', {
        toDate: new Date('2026-12-31'),
      });

      expect(
        mockPrismaService.competency_assessments.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            assessment_date: expect.objectContaining({ lte: expect.any(Date) }),
          }),
        }),
      );
    });
  });

  // =========================================================================
  // FR-009: no overallResult recalculation on the legacy update path
  // =========================================================================
  describe('updateCompetencyAssessment — overallResult recalculation', () => {
    it('refuses a both-competent patch rather than deriving a result', async () => {
      await expectOutcomeRefused(
        service.updateCompetencyAssessment(
          'ca1',
          {
            theory_result: 'competent',
            practical_result: 'competent',
          } as never,
          't1',
        ),
      );
    });

    it('refuses a not_yet_competent theory patch rather than deriving a result', async () => {
      await expectOutcomeRefused(
        service.updateCompetencyAssessment(
          'ca1',
          { theory_result: 'not_yet_competent' } as never,
          't1',
        ),
      );
    });

    it('refuses when tenantId is falsy', async () => {
      await expectOutcomeRefused(
        service.updateCompetencyAssessment('ca1', {} as any, ''),
      );
    });

    it('refuses a feedback-only patch for a missing assessment', async () => {
      mockPrismaService.competency_assessments.findFirst.mockResolvedValue(
        null,
      );
      await expectOutcomeRefused(
        service.updateCompetencyAssessment(
          'ca1',
          { feedback: 'test' } as any,
          't1',
        ),
      );
    });
  });

  describe('deleteCompetencyAssessment — no tenantId', () => {
    it('refuses when tenantId is empty', async () => {
      await expectOutcomeRefused(service.deleteCompetencyAssessment('ca1', ''));
    });
  });

  // =========================================================================
  // Branch coverage: updateLogbookEntry — ForbiddenException
  // =========================================================================
  describe('updateLogbookEntry — no tenantId', () => {
    it('should throw ForbiddenException when tenantId is empty', async () => {
      await expect(
        service.updateLogbookEntry('lb1', {} as any, {
          userId: 'u-staff',
          userRoles: ['admin'],
          tenantId: '',
        }),
      ).rejects.toThrow('Tenant context required');
    });

    it('should throw NotFoundException when entry not found', async () => {
      mockPrismaService.attachment_logbooks.findFirst.mockResolvedValue(null);

      await expect(
        service.updateLogbookEntry('lb1', {} as any, {
          userId: 'u-staff',
          userRoles: ['admin'],
          tenantId: 't1',
        }),
      ).rejects.toThrow('Logbook entry not found');
    });
  });

  // =========================================================================
  // Branch coverage: approveLogbookEntry — ForbiddenException
  // =========================================================================
  describe('approveLogbookEntry — no tenantId', () => {
    it('should throw ForbiddenException when tenantId is empty', async () => {
      await expect(
        service.approveLogbookEntry('lb1', 'u1', ''),
      ).rejects.toThrow('Tenant context required');
    });

    it('should throw NotFoundException when entry not found', async () => {
      mockPrismaService.attachment_logbooks.findFirst.mockResolvedValue(null);

      await expect(
        service.approveLogbookEntry('lb1', 'u1', 't1'),
      ).rejects.toThrow('Logbook entry not found');
    });
  });

  // =========================================================================
  // Branch coverage: findAllCompetencyUnits — search filter
  // =========================================================================
  describe('findAllCompetencyUnits — search filter', () => {
    it('should add OR clause when search is provided', async () => {
      mockPrismaService.competency_units.findMany.mockResolvedValue([]);

      await service.findAllCompetencyUnits('t1', { search: 'welding' });

      expect(mockPrismaService.competency_units.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: expect.arrayContaining([
              expect.objectContaining({ unit_title: expect.any(Object) }),
            ]),
          }),
        }),
      );
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('getStudentCompetencyProgress — branch edge cases', async () => {
    // No caller scope, tenant or student: the target check refuses before any
    // competency unit or assessment is read.
    await expectRefusal(
      { mockPrismaService },
      () => service.getStudentCompetencyProgress('', ''),
      ForbiddenException,
      'Cannot resolve the caller organization scope',
    );
  });

  describe('updateCompetencyAssessment — null theory_result fallback', () => {
    it('refuses an emptied theory_result patch instead of falling back to the stored value', async () => {
      await expectOutcomeRefused(
        service.updateCompetencyAssessment(
          'ca-1',
          {
            theory_result: '',
            practical_result: 'competent',
          } as any,
          'tn1',
        ),
      );
    });
  });
});

// Spec: features/feature-62-institution-model.md FR-006 (BP-BLUEPRINT-0498-001),
// Test Coverage Map row D3. Written, not run (owner order 2026-11-10).
describe('BP-BLUEPRINT-0498-001', () => {
  it('BP-BLUEPRINT-0498-AC-001: Two accreditors keep two competency vocabularies', async () => {
    const rules = rules62.buildRules();
    const a = await rules.vocabulary.appendVersion(
      rules62.ctx,
      rules62.ACCREDITOR_A,
      {
        organization_id: rules62.SCHOOL,
        intent_id: rules62.intent(),
        base_version_no: 0,
        source_document_ref: 'reviewed-source/accreditor-a/2026',
        accreditor_name: 'Accreditor A',
        competencies: [
          { code: 'A-WELD-01', title: 'Arc welding', status: 'active' },
        ],
        result_terms: [
          { term: 'achieved', label: 'Achieved' },
          { term: 'not_achieved', label: 'Not achieved' },
        ],
      },
    );
    const b = await rules.vocabulary.appendVersion(
      rules62.ctx,
      rules62.ACCREDITOR_B,
      {
        organization_id: rules62.SCHOOL,
        intent_id: rules62.intent(),
        base_version_no: 0,
        source_document_ref: 'reviewed-source/accreditor-b/2026',
        accreditor_name: 'Accreditor B',
        competencies: [{ code: 'B-ELEC-7', title: 'Wiring', status: 'active' }],
        result_terms: [
          { term: 'proficient', label: 'Proficient' },
          { term: 'developing', label: 'Developing' },
        ],
      },
    );

    // Two independent version chains, each with its own exact terms.
    expect(a.id).not.toBe(b.id);
    expect([a.version_no, b.version_no]).toEqual([1, 1]);
    expect(a.result_terms.map((t) => t.term)).toEqual([
      'achieved',
      'not_achieved',
    ]);
    expect(b.result_terms.map((t) => t.term)).toEqual([
      'proficient',
      'developing',
    ]);
    expect(
      rules.tables.accreditor_vocabulary_versions.map((row) => [
        row.accreditor_id,
        row.tenant_id,
        row.organization_id,
      ]),
    ).toEqual([
      [rules62.ACCREDITOR_A, rules62.TENANT, rules62.SCHOOL],
      [rules62.ACCREDITOR_B, rules62.TENANT, rules62.SCHOOL],
    ]);

    // A competency resolves only inside its own accreditor's version.
    const vocabA = {
      id: a.id,
      competencies: storedCompetencies(a.competencies),
      result_terms: storedResultTerms(a.result_terms),
    };
    const vocabB = {
      id: b.id,
      competencies: storedCompetencies(b.competencies),
      result_terms: storedResultTerms(b.result_terms),
    };
    expect(competencyInRecordedVersion(vocabA, 'A-WELD-01')?.code).toBe(
      'A-WELD-01',
    );
    expect(competencyInRecordedVersion(vocabA, 'B-ELEC-7')).toBeNull();
    expect(() =>
      assertCompetencyUsableForNewAssessment(vocabB, 'A-WELD-01'),
    ).toThrow(
      expect.objectContaining({
        response: expect.objectContaining({
          code: 'INSTITUTION.COMPETENCY.RETIRED',
        }),
      }),
    );

    // Missing evidence is never translated into a universal pass label: a
    // legacy 'competent' assessor label without a bound rule decision is
    // uncertified, and an evidence_missing decision carries no term.
    expect(
      unitCertificationClaim({
        certification_rule_version_id: null,
        certification_outcome: null,
      }),
    ).toEqual({ status: 'uncertified', certification: null });
    expect(
      unitCertificationClaim({
        certification_rule_version_id: rules62.intent(),
        certification_organization_id: rules62.SCHOOL,
        certification_outcome: 'evidence_missing',
        certification_result_term: 'achieved',
      }),
    ).toMatchObject({
      status: 'uncertified',
      certification: { result_term: null },
    });
    expect(unitCertificationClaim(null).status).toBe('not_assessed');
  });
});
