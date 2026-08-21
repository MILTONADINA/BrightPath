import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { resolveTenantLocalDate } from '../../common/tenant-timezone.util';
import { assertStudentInTenant } from '../../counseling/counseling.helpers';
import {
  assertPrefectInTenant,
  assignPrefectDutyIdempotent,
} from './prefect-tenant.helper';
import { PREFECT_BOARD_SELECT } from './prefect-board-select';
import {
  CreateSubjectCombinationDto,
  AppointPrefectDto,
  AssignPrefectDutyDto,
} from '../dto/institution.dto';

@Injectable()
export class SecondaryPrefectService {
  constructor(private readonly prisma: PrismaService) {}

  private async requireTenantId(userId: string): Promise<string> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');
    return profile.tenant_id;
  }

  async getFormStreams(userId: string) {
    const tenantId = await this.requireTenantId(userId);

    // Form streams = tenant-scoped class_sections mapped to the portal contract.
    const sections = await this.prisma.class_sections.findMany({
      where: { tenant_id: tenantId, is_active: true },
      orderBy: { name: 'asc' },
      take: 200,
    });
    return sections.map((s) => ({
      id: s.id,
      tenant_id: s.tenant_id,
      academic_year_id: s.academic_year_id ?? '',
      form_level: 0,
      stream_name: s.name,
      class_teacher_id: s.class_teacher_id ?? undefined,
      max_capacity: s.capacity ?? undefined,
      is_active: s.is_active,
      created_at: s.created_at.toISOString(),
    }));
  }

  async getFormRankings(
    userId: string,
    _form?: number,
    _stream?: string,
    _term?: number,
    _academicYearId?: string,
  ) {
    // Resolve and validate tenant (previously missing — IDOR/scope gap).
    await this.requireTenantId(userId);

    // No form-ranking aggregate table exists yet — honest empty list.
    return [] as unknown[];
  }

  async getSubjectCombinations(userId: string) {
    const tenantId = await this.requireTenantId(userId);

    // The portal's "Total Students" tile and per-card count read
    // `student_count`, which is neither a column on subject_combinations nor
    // anything this method used to return — so both rendered 0 for every
    // school. The number exists as a relation; count it here rather than
    // printing a zero that looks like a real enrolment figure.
    const rows = await this.prisma.subject_combinations.findMany({
      where: { tenant_id: tenantId },
      orderBy: { combination_name: 'asc' },
      take: 100,
      include: {
        _count: {
          select: {
            // Only CURRENT members: a row is kept when a student changes
            // combination (`change_reason` exists for exactly that), so an
            // unfiltered count would keep charging a leaver against capacity.
            student_subject_combinations: { where: { status: 'active' } },
          },
        },
      },
    });
    return rows.map(({ _count, ...row }) => ({
      ...row,
      student_count: _count.student_subject_combinations,
    }));
  }

  async createSubjectCombination(
    userId: string,
    data: CreateSubjectCombinationDto,
  ) {
    const tenantId = await this.requireTenantId(userId);

    return this.prisma.subject_combinations.create({
      data: {
        tenant_id: tenantId,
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

  async getPrefectBoard(userId: string) {
    const tenantId = await this.requireTenantId(userId);

    // PII clamp: served to STUDENT callers — see PREFECT_BOARD_SELECT.
    return this.prisma.prefect_board.findMany({
      where: { tenant_id: tenantId },
      select: PREFECT_BOARD_SELECT,
      take: 100,
    });
  }

  async appointPrefect(userId: string, data: AppointPrefectDto) {
    const tenantId = await this.requireTenantId(userId);

    // Cross-tenant FK guard: confirm the client student_id is the caller's.
    await assertStudentInTenant(this.prisma, tenantId, data.student_id);

    const activeYear = await this.prisma.academic_years.findFirst({
      where: { tenant_id: tenantId, is_current: true },
    });
    if (!activeYear)
      throw new NotFoundException('No active academic year found');

    return this.prisma.prefect_board.create({
      data: {
        tenant_id: tenantId,
        student_id: data.student_id,
        position: data.position,
        academic_year_id: activeYear.id,
        is_active: true,
        appointed_by: userId,
        category: data.category ?? null,
        house_name: data.house_name ?? null,
        responsibilities: data.responsibilities ?? [],
        appointed_date: data.appointment_date
          ? new Date(data.appointment_date)
          : new Date(),
      },
    });
  }

  async removePrefect(userId: string, id: string) {
    const tenantId = await this.requireTenantId(userId);

    // Tenant-scope the target before mutating (bare-id update was an IDOR; 404).
    const prefect = await this.prisma.prefect_board.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!prefect) throw new NotFoundException('Prefect not found');

    // @db.Date: store tenant-local calendar date at UTC-midnight, not the raw
    // UTC instant (which truncates to the UTC day = off-by-one east of UTC).
    const endDate = new Date(
      await resolveTenantLocalDate(this.prisma, tenantId),
    );
    return this.prisma.prefect_board.update({
      where: { id },
      data: { is_active: false, end_date: endDate },
    });
  }

  async getPrefectDutyRoster(userId: string) {
    const tenantId = await this.requireTenantId(userId);

    return this.prisma.prefect_duty_roster.findMany({
      where: { tenant_id: tenantId },
      // Include the prefect so the roster's prefect column renders (was empty).
      include: { prefect_board: { select: PREFECT_BOARD_SELECT } },
      orderBy: { duty_date: 'desc' },
      take: 100,
    });
  }

  async assignPrefectDuty(userId: string, data: AssignPrefectDutyDto) {
    const tenantId = await this.requireTenantId(userId);

    await assertPrefectInTenant(this.prisma, tenantId, data.prefect_id);

    // R85 idempotency: dedup on (tenant, prefect, duty date, duty type).
    return assignPrefectDutyIdempotent(this.prisma, tenantId, data);
  }
}
