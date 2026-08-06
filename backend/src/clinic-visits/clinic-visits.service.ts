import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateClinicVisitDto } from './dto/create-clinic-visit.dto';
import { UpdateClinicVisitDto } from './dto/update-clinic-visit.dto';
// prettier-ignore
import {
  assertProfileInTenant,
  assertStudentInTenant,
} from '../counseling/counseling.helpers';
import { upsertClinicVisitById } from './clinic-visits.helpers';

export interface ClinicVisitFilters {
  studentId?: string;
  startDate?: string;
  endDate?: string;
  attendedBy?: string;
}

type Row = Prisma.clinic_visitsGetPayload<Record<string, never>>;

/**
 * Clinic (infirmary) visit records. Every query is scoped by tenant_id (the
 * caller's, never the client's) on top of the clinic_visits_tenant_iso RLS
 * policy. Prisma Decimal/Date/Time values are normalised to the JSON shapes
 * the clients consume (number, YYYY-MM-DD, HH:mm:ss).
 */
@Injectable()
export class ClinicVisitsService {
  constructor(private readonly prisma: PrismaService) {}

  private static toResponse(row: Row) {
    return {
      ...row,
      visit_date: row.visit_date?.toISOString().slice(0, 10) ?? null,
      visit_time: row.visit_time?.toISOString().slice(11, 19) ?? null,
      temperature: row.temperature == null ? null : Number(row.temperature),
      weight: row.weight == null ? null : Number(row.weight),
      created_at: row.created_at?.toISOString() ?? null,
      updated_at: row.updated_at?.toISOString() ?? null,
    };
  }

  private static parseTime(t?: string): Date | undefined {
    if (!t) return undefined;
    const full = /^\d{2}:\d{2}$/.test(t) ? `${t}:00` : t;
    return new Date(`1970-01-01T${full}Z`);
  }

  // `userId` = authenticated caller. Clients treat attended_by as
  // server-derived and never send it; the offline replay derives it
  // (sync-clinic.runner: `attended_by: userId`) but this path stored NULL,
  // so one nurse's visit was attributed offline and anonymous online.
  async create(tenantId: string, dto: CreateClinicVisitDto, userId?: string) {
    await assertStudentInTenant(this.prisma, tenantId, dto.student_id);
    await assertProfileInTenant(this.prisma, tenantId, dto.attended_by);
    const data: Prisma.clinic_visitsCreateInput = {
      tenant_id: tenantId,
      student_id: dto.student_id,
      complaint: dto.complaint,
      status: dto.status ?? 'observation',
      diagnosis: dto.diagnosis ?? null,
      treatment: dto.treatment ?? null,
      prescription: dto.prescription ?? null,
      temperature: dto.temperature ?? null,
      blood_pressure: dto.blood_pressure ?? null,
      weight: dto.weight ?? null,
      referred_to: dto.referred_to ?? null,
      return_to_class: dto.return_to_class ?? true,
      // Explicit DTO value wins (tenant-asserted above); else the caller.
      attended_by: dto.attended_by ?? userId ?? null,
      notes: dto.notes ?? null,
      ...(dto.visit_date
        ? { visit_date: new Date(`${dto.visit_date}T00:00:00Z`) }
        : {}),
      ...(dto.visit_time
        ? { visit_time: ClinicVisitsService.parseTime(dto.visit_time) }
        : {}),
    };
    // R9-22: honour the client-supplied id for idempotent offline replay so a
    // committed-but-response-lost online POST dedupes instead of double-inserting.
    if (dto.id) {
      const existing = await upsertClinicVisitById(
        this.prisma,
        tenantId,
        dto.id,
        data,
      );
      if (existing) return ClinicVisitsService.toResponse(existing);
    }
    const row = await this.prisma.clinic_visits.create({ data });
    return ClinicVisitsService.toResponse(row);
  }

  async findAll(tenantId: string, filters: ClinicVisitFilters = {}) {
    const where: Prisma.clinic_visitsWhereInput = {
      tenant_id: tenantId,
      deleted_at: null,
    };
    if (filters.studentId) where.student_id = filters.studentId;
    if (filters.attendedBy) where.attended_by = filters.attendedBy;
    if (filters.startDate || filters.endDate) {
      where.visit_date = {
        ...(filters.startDate
          ? { gte: new Date(`${filters.startDate}T00:00:00Z`) }
          : {}),
        ...(filters.endDate
          ? { lte: new Date(`${filters.endDate}T00:00:00Z`) }
          : {}),
      };
    }
    const rows = await this.prisma.clinic_visits.findMany({
      where,
      orderBy: [{ visit_date: 'desc' }, { visit_time: 'desc' }],
      take: 100,
    });
    return rows.map((r) => ClinicVisitsService.toResponse(r));
  }

  async findByStudent(tenantId: string, studentId: string) {
    const rows = await this.prisma.clinic_visits.findMany({
      where: { tenant_id: tenantId, student_id: studentId, deleted_at: null },
      orderBy: [{ visit_date: 'desc' }, { visit_time: 'desc' }],
      take: 100,
    });
    return rows.map((r) => ClinicVisitsService.toResponse(r));
  }

  async update(tenantId: string, id: string, dto: UpdateClinicVisitDto) {
    await this.ensureExists(tenantId, id);
    if (dto.student_id !== undefined)
      await assertStudentInTenant(this.prisma, tenantId, dto.student_id);
    if (dto.attended_by !== undefined)
      await assertProfileInTenant(this.prisma, tenantId, dto.attended_by);
    const data: Prisma.clinic_visitsUpdateInput = { updated_at: new Date() };
    const assign = <K extends keyof UpdateClinicVisitDto>(k: K) => {
      if (dto[k] !== undefined) (data as Record<string, unknown>)[k] = dto[k];
    };
    // prettier-ignore
    ([
      'student_id', 'complaint', 'status', 'diagnosis', 'treatment',
      'prescription', 'temperature', 'blood_pressure', 'weight', 'referred_to',
      'return_to_class', 'attended_by', 'notes',
    ] as (keyof UpdateClinicVisitDto)[]).forEach(assign);
    if (dto.visit_date)
      data.visit_date = new Date(`${dto.visit_date}T00:00:00Z`);
    if (dto.visit_time)
      data.visit_time = ClinicVisitsService.parseTime(dto.visit_time);

    const row = await this.prisma.clinic_visits.update({ where: { id }, data });
    return ClinicVisitsService.toResponse(row);
  }

  async remove(tenantId: string, id: string) {
    await this.ensureExists(tenantId, id);
    // BDB-5: clinic_visits is a medical record — soft-delete (tenant-scoped),
    // never hard delete.
    await this.prisma.clinic_visits.updateMany({
      where: { id, tenant_id: tenantId, deleted_at: null },
      data: { deleted_at: new Date() },
    });
    return { success: true };
  }

  async getStatistics(tenantId: string, startDate?: string, endDate?: string) {
    const where: Prisma.clinic_visitsWhereInput = {
      tenant_id: tenantId,
      deleted_at: null,
    };
    if (startDate || endDate) {
      where.visit_date = {
        ...(startDate ? { gte: new Date(`${startDate}T00:00:00Z`) } : {}),
        ...(endDate ? { lte: new Date(`${endDate}T00:00:00Z`) } : {}),
      };
    }
    const rows = await this.prisma.clinic_visits.findMany({
      // prisma-scan-allow-unbounded: tenant-scoped analytics aggregate that
      // must visit every matching visit to derive byComplaint/referrals.
      where,
      select: { complaint: true, status: true, referred_to: true },
    });
    const byComplaint: Record<string, number> = {};
    let referrals = 0;
    for (const r of rows) {
      const key = r.complaint?.trim() || 'Unspecified';
      byComplaint[key] = (byComplaint[key] ?? 0) + 1;
      if (r.status === 'referred' || r.referred_to) referrals += 1;
    }
    return { totalVisits: rows.length, byComplaint, referrals };
  }

  private async ensureExists(tenantId: string, id: string) {
    const found = await this.prisma.clinic_visits.findFirst({
      where: { id, tenant_id: tenantId, deleted_at: null },
      select: { id: true },
    });
    if (!found) throw new NotFoundException(`Clinic visit ${id} not found`);
  }
}
