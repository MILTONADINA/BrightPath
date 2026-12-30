// Feature 62 anchor imports (FR-008 BP-BLUEPRINT-0500-001; D3).
import * as rules62 from '../institution-rules/institution-rules.spec-fixture';
import type { InstitutionRulesCurriculumVersionDto } from '../institution-rules/dto/institution-rules-curriculum.dto';
import { gradeFromCurriculumRule } from '../institution-rules/institution-rules-decision.helper';
import type { CurriculumRule } from '../institution-rules/institution-rules-shapes.helper';
import { Test, TestingModule } from '@nestjs/testing';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { UniversityWriteService } from './university-write.service';
import { PrismaService } from '../prisma/prisma.service';
import { universityTestContext } from './university-test-context.spec-helper';

describe('UniversityWriteService', () => {
  let service: UniversityWriteService;

  const mockPrisma = {
    profiles: { findUnique: jest.fn() },
    courses: { findFirst: jest.fn() },
    academic_years: { findFirst: jest.fn() },
    staff: { findFirst: jest.fn() },
    students: { findFirst: jest.fn() },
    programs: { findFirst: jest.fn() },
    course_offerings: { create: jest.fn() },
    student_program_enrollments: { findFirst: jest.fn(), create: jest.fn() },
  };

  const USER = 'user-1';
  const TENANT = 'tenant-1';
  const ADMIN_CONTEXT = universityTestContext(TENANT, USER);

  const offeringDto = {
    course_id: 'c-1',
    academic_year_id: 'ay-1',
    semester: 1,
  };
  const enrollmentDto = {
    student_id: 's-1',
    program_id: 'p-1',
    admission_year: 2026,
    expected_completion_year: 2030,
    registration_number: '  REG-1  ',
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UniversityWriteService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(UniversityWriteService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('createCourseOffering', () => {
    it('requires tenant-wide authority for a resource with no school key', async () => {
      await expect(
        service.createCourseOffering(
          universityTestContext(TENANT, USER, 'admin', 'org-a'),
          offeringDto,
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrisma.course_offerings.create).not.toHaveBeenCalled();
    });

    it('uses the immutable request tenant without re-reading profiles', async () => {
      mockPrisma.courses.findFirst.mockResolvedValue(null);
      await expect(
        service.createCourseOffering(ADMIN_CONTEXT, offeringDto),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(mockPrisma.profiles.findUnique).not.toHaveBeenCalled();
    });

    it('throws NotFound when the course is not in tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      mockPrisma.courses.findFirst.mockResolvedValue(null);
      await expect(
        service.createCourseOffering(ADMIN_CONTEXT, offeringDto),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(mockPrisma.courses.findFirst).toHaveBeenCalledWith({
        where: { id: 'c-1', tenant_id: TENANT },
        select: { id: true },
      });
    });

    it('throws NotFound when the academic year is not in tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      mockPrisma.courses.findFirst.mockResolvedValue({ id: 'c-1' });
      mockPrisma.academic_years.findFirst.mockResolvedValue(null);
      await expect(
        service.createCourseOffering(ADMIN_CONTEXT, offeringDto),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('throws NotFound when a supplied lecturer is not in tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      mockPrisma.courses.findFirst.mockResolvedValue({ id: 'c-1' });
      mockPrisma.academic_years.findFirst.mockResolvedValue({ id: 'ay-1' });
      mockPrisma.staff.findFirst.mockResolvedValue(null);
      await expect(
        service.createCourseOffering(ADMIN_CONTEXT, {
          ...offeringDto,
          lecturer_id: 'l-1',
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(mockPrisma.staff.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'l-1',
          tenant_id: TENANT,
          deleted_at: null,
          employment_status: { in: ['active', 'probation', 'on_leave'] },
        },
        select: { id: true },
      });
    });

    it('creates a tenant-scoped offering with defaults for optional fields', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      mockPrisma.courses.findFirst.mockResolvedValue({ id: 'c-1' });
      mockPrisma.academic_years.findFirst.mockResolvedValue({ id: 'ay-1' });
      mockPrisma.course_offerings.create.mockResolvedValue({ id: 'off-1' });

      const result = await service.createCourseOffering(
        ADMIN_CONTEXT,
        offeringDto,
      );

      expect(result).toEqual({ id: 'off-1' });
      expect(mockPrisma.staff.findFirst).not.toHaveBeenCalled();
      expect(mockPrisma.course_offerings.create).toHaveBeenCalledWith({
        data: {
          tenant_id: TENANT,
          course_id: 'c-1',
          academic_year_id: 'ay-1',
          semester: 1,
          lecturer_id: null,
          max_enrollment: null,
          current_enrollment: 0,
          venue: null,
          schedule_details: null,
          is_active: true,
        },
      });
    });

    it('persists supplied optional fields and trims text', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      mockPrisma.courses.findFirst.mockResolvedValue({ id: 'c-1' });
      mockPrisma.academic_years.findFirst.mockResolvedValue({ id: 'ay-1' });
      mockPrisma.staff.findFirst.mockResolvedValue({ id: 'l-1' });
      mockPrisma.course_offerings.create.mockResolvedValue({ id: 'off-2' });

      await service.createCourseOffering(ADMIN_CONTEXT, {
        ...offeringDto,
        lecturer_id: 'l-1',
        max_enrollment: 40,
        venue: '  Hall A  ',
        schedule_details: '  Mon 9am  ',
        is_active: false,
      });

      expect(mockPrisma.course_offerings.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          lecturer_id: 'l-1',
          max_enrollment: 40,
          venue: 'Hall A',
          schedule_details: 'Mon 9am',
          is_active: false,
        }),
      });
      expect(mockPrisma.staff.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ deleted_at: null }),
        }),
      );
    });
  });

  describe('createEnrollment', () => {
    it('rejects a student outside the authorizing organization', async () => {
      mockPrisma.students.findFirst.mockResolvedValue({
        id: 's-1',
        organization_id: 'org-b',
      });
      await expect(
        service.createEnrollment(
          universityTestContext(TENANT, USER, 'admin', 'org-a'),
          enrollmentDto,
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(
        mockPrisma.student_program_enrollments.create,
      ).not.toHaveBeenCalled();
    });

    it('throws NotFound when the student is not in tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      mockPrisma.students.findFirst.mockResolvedValue(null);
      await expect(
        service.createEnrollment(ADMIN_CONTEXT, enrollmentDto),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(mockPrisma.students.findFirst).toHaveBeenCalledWith({
        where: {
          id: 's-1',
          tenant_id: TENANT,
          deleted_at: null,
          current_status: { in: ['active', 'enrolled'] },
        },
        select: { id: true, organization_id: true },
      });
    });

    it('throws NotFound when the program is not in tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      mockPrisma.students.findFirst.mockResolvedValue({
        id: 's-1',
        organization_id: 'org-a',
      });
      mockPrisma.programs.findFirst.mockResolvedValue(null);
      await expect(
        service.createEnrollment(ADMIN_CONTEXT, enrollmentDto),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('throws Conflict on a duplicate registration number', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      mockPrisma.students.findFirst.mockResolvedValue({
        id: 's-1',
        organization_id: 'org-a',
      });
      mockPrisma.programs.findFirst.mockResolvedValue({
        id: 'p-1',
        organization_id: 'org-a',
      });
      mockPrisma.student_program_enrollments.findFirst.mockResolvedValue({
        id: 'dup',
      });
      await expect(
        service.createEnrollment(ADMIN_CONTEXT, enrollmentDto),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(
        mockPrisma.student_program_enrollments.findFirst,
      ).toHaveBeenCalledWith({
        where: { tenant_id: TENANT, registration_number: 'REG-1' },
        select: { id: true },
      });
    });

    it('creates a trimmed, tenant-scoped enrollment with defaults', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      mockPrisma.students.findFirst.mockResolvedValue({
        id: 's-1',
        organization_id: 'org-a',
      });
      mockPrisma.programs.findFirst.mockResolvedValue({
        id: 'p-1',
        organization_id: 'org-a',
      });
      mockPrisma.student_program_enrollments.findFirst.mockResolvedValue(null);
      mockPrisma.student_program_enrollments.create.mockResolvedValue({
        id: 'enr-1',
        cumulative_gpa: null,
      });

      const result = await service.createEnrollment(
        ADMIN_CONTEXT,
        enrollmentDto,
      );

      expect(result).toEqual({ id: 'enr-1', cumulative_gpa: null });
      expect(
        mockPrisma.student_program_enrollments.create,
      ).toHaveBeenCalledWith({
        data: {
          tenant_id: TENANT,
          student_id: 's-1',
          program_id: 'p-1',
          admission_year: 2026,
          expected_completion_year: 2030,
          registration_number: 'REG-1',
          current_year_level: 1,
          current_semester: 1,
          status: 'active',
        },
      });
    });

    it('honors supplied level/semester/status and numifies gpa', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      mockPrisma.students.findFirst.mockResolvedValue({
        id: 's-1',
        organization_id: 'org-a',
      });
      mockPrisma.programs.findFirst.mockResolvedValue({
        id: 'p-1',
        organization_id: 'org-a',
      });
      mockPrisma.student_program_enrollments.findFirst.mockResolvedValue(null);
      mockPrisma.student_program_enrollments.create.mockResolvedValue({
        id: 'enr-2',
        cumulative_gpa: { toString: () => '3.5' },
      });

      const result = await service.createEnrollment(ADMIN_CONTEXT, {
        ...enrollmentDto,
        current_year_level: 2,
        current_semester: 3,
        status: 'deferred',
      });

      expect(result.cumulative_gpa).toBe(3.5);
      expect(
        mockPrisma.student_program_enrollments.create,
      ).toHaveBeenCalledWith({
        data: expect.objectContaining({
          current_year_level: 2,
          current_semester: 3,
          status: 'deferred',
        }),
      });
    });

    it('requires the destination program to share the student organization', async () => {
      mockPrisma.students.findFirst.mockResolvedValue({
        id: 's-1',
        organization_id: 'org-a',
      });
      mockPrisma.programs.findFirst.mockResolvedValue(null);
      await expect(
        service.createEnrollment(ADMIN_CONTEXT, enrollmentDto),
      ).rejects.toBeInstanceOf(NotFoundException);

      expect(mockPrisma.profiles.findUnique).not.toHaveBeenCalled();
      expect(
        mockPrisma.student_program_enrollments.create,
      ).not.toHaveBeenCalled();
    });
  });
});

// Spec: features/feature-62-institution-model.md FR-008 (BP-BLUEPRINT-0500-001),
// Test Coverage Map row D3. Written, not run (owner order 2026-11-10).
describe('BP-BLUEPRINT-0500-001', () => {
  /** A polytechnic programme deliberately outside any illustrated duration or scale. */
  const curriculum62 = (
    overrides: Partial<InstitutionRulesCurriculumVersionDto> = {},
  ): InstitutionRulesCurriculumVersionDto => ({
    organization_id: rules62.SCHOOL,
    intent_id: rules62.intent(),
    base_version_no: 0,
    source_document_ref: 'reviewed-source/polytechnic-handbook/2026',
    duration: { value: '18', unit: 'months' },
    credit: {
      system: 'Fixture credit system',
      total_required: '95.5',
      unit_label: 'units',
    },
    grading: {
      scale_name: 'Fixture four-band scale',
      bands: [
        { label: 'D', minimum: '0', maximum: '44.99', passing: false },
        { label: 'C', minimum: '45', maximum: '59.99', passing: true },
        { label: 'B', minimum: '60', maximum: '74.99', passing: true },
        { label: 'A', minimum: '75', maximum: '100', passing: true },
      ],
    },
    practical: { required: true, minimum_hours: 310 },
    attachment: { required: false },
    ...overrides,
  });

  it('BP-BLUEPRINT-0500-AC-001: Polytechnic programmes outside the example are governed by their own rules', async () => {
    const rules = rules62.buildRules();
    const v1 = await rules.curriculum.appendVersion(
      rules62.ctx,
      rules62.UNIVERSITY_PROGRAMME,
      curriculum62(),
    );
    expect(v1).toMatchObject({
      version_no: 1,
      duration: { value: '18', unit: 'months' },
    });
    const asRule = (v: typeof v1) => ({
      id: v.id,
      rule: v as unknown as CurriculumRule,
    });
    expect(gradeFromCurriculumRule(asRule(v1), '46')).toMatchObject({
      label: 'C',
      passing: true,
      scale_name: 'Fixture four-band scale',
      curriculum_rule_version_id: v1.id,
    });

    // The programme's next rule version governs on its own scale; v1 keeps v1's.
    const v2 = await rules.curriculum.appendVersion(
      rules62.ctx,
      rules62.UNIVERSITY_PROGRAMME,
      curriculum62({
        base_version_no: 1,
        duration: { value: '5', unit: 'terms' },
        grading: {
          scale_name: 'Fixture pass/fail scale',
          bands: [
            { label: 'Fail', minimum: '0', maximum: '49.99', passing: false },
            { label: 'Pass', minimum: '50', maximum: '100', passing: true },
          ],
        },
      }),
    );
    expect(v2.version_no).toBe(2);
    expect(gradeFromCurriculumRule(asRule(v2), '46')).toMatchObject({
      label: 'Fail',
      passing: false,
    });
    expect(gradeFromCurriculumRule(asRule(v1), '46').label).toBe('C');

    // No selected rule version: refused, never an example default.
    expect(() => gradeFromCurriculumRule(null, '46')).toThrow(
      expect.objectContaining({
        response: expect.objectContaining({
          code: 'INSTITUTION.AUTHORITY.REQUIRED',
        }),
      }),
    );
    // A missing element is never defaulted; nothing is written.
    const before = rules.tables.curriculum_rule_versions.length;
    await rules62.expectCode(
      rules.curriculum.appendVersion(
        rules62.ctx,
        rules62.UNIVERSITY_PROGRAMME,
        curriculum62({ base_version_no: 2, duration: undefined }),
      ),
      'INSTITUTION.RULE.INCOMPLETE',
      422,
    );
    expect(rules.tables.curriculum_rule_versions).toHaveLength(before);
    // Another leaf cannot read or extend this programme's rules.
    await expect(
      rules.curriculum.appendVersion(
        rules62.otherLeafCtx,
        rules62.UNIVERSITY_PROGRAMME,
        curriculum62({ organization_id: rules62.OTHER_SCHOOL }),
      ),
    ).rejects.toMatchObject({ status: 404 });
  });
});
