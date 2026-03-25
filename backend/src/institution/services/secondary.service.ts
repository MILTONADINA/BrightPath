import { Injectable, ForbiddenException, NotFoundException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  CreateSubjectCombinationDto,
  AppointPrefectDto,
  AssignPrefectDutyDto,
  CreateUniversityApplicationDto,
  UpdateUniversityApplicationDto,
  CreateCareerAssessmentDto,
  RegisterSubjectCombinationDto,
  WithdrawSubjectCombinationDto,
} from '../dto/institution.dto';

@Injectable()
export class SecondaryService {
  constructor(private readonly prisma: PrismaService) {}

  async getFormStreams(userId: string) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    // Table form_streams not found in schema. Returning empty.
    return [] as unknown[];
  }

  // Stubbed - no async needed since returns literal
  getFormRankings(
    _userId: string,
    _form?: number,
    _stream?: string,
    _term?: number,
    _academicYearId?: string,
  ) {
    // Stubbed due to missing schema verification for 'form_ranking_history'
    return [] as unknown[];
  }

  async getSubjectCombinations(userId: string) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    return this.prisma.subject_combinations.findMany({
      where: { tenant_id: profile.tenant_id },
      orderBy: { combination_name: 'asc' },
      take: 100,
    });
  }

  async createSubjectCombination(
    userId: string,
    data: CreateSubjectCombinationDto,
  ) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    return this.prisma.subject_combinations.create({
      data: {
        tenant_id: profile.tenant_id,
        combination_code: data.combination_code,
        combination_name: data.combination_name,
        stream: data.stream ?? null,
        subjects: data.subjects,
        requirements: data.requirements ?? null,
        career_paths: data.career_paths ?? null,
        max_capacity: data.max_capacity ?? null,
      },
    });
  }

  // ----------------------------------------------------------------------
  // Prefect Board
  // ----------------------------------------------------------------------

  async getPrefectBoard(userId: string) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    return this.prisma.prefect_board.findMany({
      where: { tenant_id: profile.tenant_id },
      include: {
        students: { include: { profiles: true } },
        academic_years: true,
      },
      take: 100,
    });
  }

  async appointPrefect(userId: string, data: AppointPrefectDto) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    // Get active academic year for this tenant
    const activeYear = await this.prisma.academic_years.findFirst({
      where: { tenant_id: profile.tenant_id, is_current: true },
    });
    if (!activeYear) throw new NotFoundException('No active academic year found');

    return this.prisma.prefect_board.create({
      data: {
        tenant_id: profile.tenant_id,
        student_id: data.student_id,
        position: data.position,
        academic_year_id: activeYear.id,
        is_active: true,
        appointed_date: data.appointment_date
          ? new Date(data.appointment_date)
          : new Date(),
      },
    });
  }

  async removePrefect(userId: string, id: string) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    return this.prisma.prefect_board.update({
      where: { id },
      data: { is_active: false, end_date: new Date() },
    });
  }

  async getPrefectDutyRoster(userId: string) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    return this.prisma.prefect_duty_roster.findMany({
      where: { tenant_id: profile.tenant_id },
      orderBy: { duty_date: 'desc' },
      take: 100,
    });
  }

  async assignPrefectDuty(userId: string, data: AssignPrefectDutyDto) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    return this.prisma.prefect_duty_roster.create({
      data: {
        tenant_id: profile.tenant_id,
        prefect_id: data.prefect_id,
        duty_date: new Date(data.duty_date),
        duty_type: data.duty,
        time_slot: data.shift ?? null,
        location: data.notes ?? null,
      },
    });
  }

  // ----------------------------------------------------------------------
  // University Applications
  // ----------------------------------------------------------------------

  async getUniversityApplications(
    userId: string,
    studentId?: string,
    status?: string,
  ) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    const where: Prisma.university_applicationsWhereInput = {
      tenant_id: profile.tenant_id,
    };
    if (studentId) where.student_id = studentId;
    if (status && status !== 'All') where.status = status;

    return this.prisma.university_applications.findMany({
      where,
      include: {
        students: { include: { profiles: true } },
      },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  async createUniversityApplication(
    userId: string,
    data: CreateUniversityApplicationDto,
  ) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    // Resolve staff if counselor
    const staff = await this.prisma.staff.findFirst({
      where: { user_id: userId },
    });

    return this.prisma.university_applications.create({
      data: {
        tenant_id: profile.tenant_id,
        student_id: data.student_id ?? userId,
        university_name: data.university_name,
        program_applied: data.course ?? 'General',
        status: data.status ?? 'pending',
        counselor_id: staff?.id ?? null,
      },
    });
  }

  async updateUniversityApplication(
    userId: string,
    id: string,
    data: UpdateUniversityApplicationDto,
  ) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    return this.prisma.university_applications.update({
      where: { id },
      data: {
        status: data.status,
        notes: data.notes,
      },
    });
  }

  // ----------------------------------------------------------------------
  // Career Assessments
  // ----------------------------------------------------------------------

  async getCareerAssessments(userId: string, studentId: string) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    return this.prisma.career_assessments.findMany({
      where: { tenant_id: profile.tenant_id, student_id: studentId },
      orderBy: { assessment_date: 'desc' },
      take: 100,
    });
  }

  async createCareerAssessment(
    userId: string,
    data: CreateCareerAssessmentDto,
  ) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    return this.prisma.career_assessments.create({
      data: {
        tenant_id: profile.tenant_id,
        student_id: data.student_id,
        assessment_date: data.assessment_date
          ? new Date(data.assessment_date)
          : new Date(),
        assessment_type: data.assessment_type,
        results: data.results
          ? (JSON.parse(data.results) as Prisma.InputJsonValue)
          : {},
        recommended_careers: data.recommendations ? [data.recommendations] : [],
      },
    });
  }

  // ----------------------------------------------------------------------
  // Course Registration (Subject Combinations)
  // ----------------------------------------------------------------------

  async getStudentSubjectRegistrations(userId: string, studentId?: string) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    const targetStudentId = studentId ?? userId;

    return this.prisma.student_subject_combinations.findMany({
      where: {
        tenant_id: profile.tenant_id,
        student_id: targetStudentId,
      },
      include: {
        subject_combinations: true,
        academic_years: true,
      },
      orderBy: { enrolled_date: 'desc' },
      take: 100,
    });
  }

  async registerSubjectCombination(
    userId: string,
    data: RegisterSubjectCombinationDto,
  ) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    const targetStudentId = data.student_id ?? userId;

    // Get active academic year if not provided
    let academicYearId = data.academic_year_id;
    if (!academicYearId) {
      const activeYear = await this.prisma.academic_years.findFirst({
        where: { tenant_id: profile.tenant_id, is_current: true },
      });
      academicYearId = activeYear?.id;
    }

    // Check if already registered
    const existing = await this.prisma.student_subject_combinations.findFirst({
      where: {
        tenant_id: profile.tenant_id,
        student_id: targetStudentId,
        combination_id: data.combination_id,
        status: 'active',
      },
    });

    if (existing) {
      throw new ConflictException('Student is already registered for this combination');
    }

    return this.prisma.student_subject_combinations.create({
      data: {
        tenant_id: profile.tenant_id,
        student_id: targetStudentId,
        combination_id: data.combination_id,
        academic_year_id: academicYearId,
        enrolled_date: new Date(),
        status: 'active',
      },
      include: {
        subject_combinations: true,
      },
    });
  }

  async withdrawSubjectCombination(
    userId: string,
    data: WithdrawSubjectCombinationDto,
  ) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    // Verify registration exists and belongs to tenant
    const registration =
      await this.prisma.student_subject_combinations.findFirst({
        where: {
          id: data.registration_id,
          tenant_id: profile.tenant_id,
        },
      });

    if (!registration) {
      throw new NotFoundException('Registration not found');
    }

    // Update status to withdrawn
    return this.prisma.student_subject_combinations.update({
      where: { id: data.registration_id },
      data: {
        status: 'withdrawn',
        change_reason: data.reason ?? 'Withdrawn by user',
        updated_at: new Date(),
      },
    });
  }
}
