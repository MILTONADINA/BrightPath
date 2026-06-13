import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { assertStudentInTenant } from '../../counseling/counseling.helpers';
import {
  CreateSubjectCombinationDto,
  AppointPrefectDto,
  AssignPrefectDutyDto,
} from '../dto/institution.dto';

@Injectable()
export class SecondaryPrefectService {
  constructor(private readonly prisma: PrismaService) {}

  async getFormStreams(userId: string) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    // Form streams are class_sections scoped to the tenant. Map to the portal
    // FormStream contract (apps/portal/src/lib/api/institution/secondary.ts).
    const sections = await this.prisma.class_sections.findMany({
      where: { tenant_id: profile.tenant_id, is_active: true },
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
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');

    // No dedicated form-ranking aggregate table exists in the schema yet, so
    // there is genuinely nothing to return. Returning an honest empty list
    // (tenant-validated) — see needs_table note in the remediation report.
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

    // Cross-tenant FK guard: the body student_id is client-supplied and Prisma
    // bypasses RLS, so confirm it is the caller's before appointing — otherwise
    // getPrefects's include:{students:{profiles}} leaks that tenant's PII.
    await assertStudentInTenant(
      this.prisma,
      profile.tenant_id,
      data.student_id,
    );

    const activeYear = await this.prisma.academic_years.findFirst({
      where: { tenant_id: profile.tenant_id, is_current: true },
    });
    if (!activeYear)
      throw new NotFoundException('No active academic year found');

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

    // Tenant-scope the target before mutating (was a bare-id update → cross-tenant
    // write IDOR). findFirst returns null for another tenant's row, so we 404
    // without leaking existence — mirrors jss-clubs.service.ts deleteClub.
    const prefect = await this.prisma.prefect_board.findFirst({
      where: { id, tenant_id: profile.tenant_id },
    });
    if (!prefect) throw new NotFoundException('Prefect not found');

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
}
