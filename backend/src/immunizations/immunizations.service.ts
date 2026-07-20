import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateImmunizationDto } from './dto/create-immunization.dto';
import { assertStudentInTenant } from '../counseling/counseling.helpers';
import { startOfTenantLocalDay } from '../common/tenant-timezone.util';

type Row = Prisma.immunization_recordsGetPayload<Record<string, never>>;

/**
 * Student immunization records. Tenant-scoped on every query (caller tenant,
 * never the client's) atop the immunization_records_tenant_iso RLS policy.
 * @db.Date columns are serialised to YYYY-MM-DD for the clients.
 */
@Injectable()
export class ImmunizationsService {
  constructor(private readonly prisma: PrismaService) {}

  private static date(d: Date | null): string | null {
    return d ? d.toISOString().slice(0, 10) : null;
  }

  private static toResponse(row: Row) {
    return {
      ...row,
      administration_date: ImmunizationsService.date(row.administration_date),
      next_dose_date: ImmunizationsService.date(row.next_dose_date),
      created_at: row.created_at?.toISOString() ?? null,
      updated_at: row.updated_at?.toISOString() ?? null,
    };
  }

  async create(tenantId: string, dto: CreateImmunizationDto) {
    await assertStudentInTenant(this.prisma, tenantId, dto.student_id);
    const administrationDate = new Date(`${dto.administration_date}T00:00:00Z`);
    const doseNumber = dto.dose_number ?? null;
    // R69 idempotency: immunization_records has no @@unique (migration
    // 20260720010000 adds one), so a plain findFirst→create lets two
    // double-submitted requests (nurse double-click / offline replay) both miss
    // and both INSERT a duplicate vaccination row (inflating coverage stats).
    // Serialize the read-then-create on the natural key with a tx-scoped
    // advisory lock: the second caller blocks until the first commits, sees its
    // row, and returns it (documented idempotent behaviour).
    const lockKey = `imm:${tenantId}:${dto.student_id}:${dto.vaccine_name}:${doseNumber}:${dto.administration_date}`;
    const row = await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw(
        Prisma.sql`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`,
      );
      const existing = await tx.immunization_records.findFirst({
        where: {
          tenant_id: tenantId,
          student_id: dto.student_id,
          vaccine_name: dto.vaccine_name,
          dose_number: doseNumber,
          administration_date: administrationDate,
        },
      });
      if (existing) return existing;
      return tx.immunization_records.create({
        data: {
          tenant_id: tenantId,
          student_id: dto.student_id,
          vaccine_name: dto.vaccine_name,
          vaccine_code: dto.vaccine_code ?? null,
          dose_number: doseNumber,
          administration_date: administrationDate,
          next_dose_date: dto.next_dose_date
            ? new Date(`${dto.next_dose_date}T00:00:00Z`)
            : null,
          administered_by: dto.administered_by ?? null,
          clinic_facility: dto.clinic_facility ?? null,
          batch_number: dto.batch_number ?? null,
          side_effects: dto.side_effects ?? null,
          verified: false,
        },
      });
    });
    return ImmunizationsService.toResponse(row);
  }

  async findByStudent(tenantId: string, studentId: string) {
    const rows = await this.prisma.immunization_records.findMany({
      where: { tenant_id: tenantId, student_id: studentId },
      orderBy: { administration_date: 'desc' },
      take: 100,
    });
    return rows.map((r) => ImmunizationsService.toResponse(r));
  }

  async verify(tenantId: string, id: string) {
    const found = await this.prisma.immunization_records.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!found) throw new NotFoundException(`Immunization ${id} not found`);
    const row = await this.prisma.immunization_records.update({
      where: { id },
      data: { verified: true, updated_at: new Date() },
    });
    return ImmunizationsService.toResponse(row);
  }

  /** Vaccinations whose next dose falls within the next `daysAhead` days. */
  async upcoming(tenantId: string, daysAhead = 30) {
    // next_dose_date is @db.Date: anchor the window at the tenant-local
    // start-of-day, not server-UTC midnight (`setUTCHours`), which for a UTC+
    // tenant near midnight would include/exclude the wrong calendar day.
    const start = await startOfTenantLocalDay(this.prisma, tenantId);
    const end = new Date(start);
    end.setUTCDate(end.getUTCDate() + daysAhead);
    const rows = await this.prisma.immunization_records.findMany({
      where: { tenant_id: tenantId, next_dose_date: { gte: start, lte: end } },
      select: { student_id: true, vaccine_name: true, next_dose_date: true },
      orderBy: { next_dose_date: 'asc' },
      take: 200,
    });
    return rows.map((r) => ({
      student_id: r.student_id,
      vaccine_name: r.vaccine_name,
      next_dose_date: ImmunizationsService.date(r.next_dose_date),
    }));
  }

  /** Per-vaccine coverage: vaccinated distinct students over total students. */
  async coverage(tenantId: string, vaccineNames?: string[]) {
    // Numerator and denominator must span the SAME live-student population.
    // immunization_records has no Prisma relation to students (scalar
    // student_id only), so we load the live student ids and use them to both
    // size the denominator and filter the vaccinated set. Without this, a
    // vaccinated student who is later soft-deleted leaves the denominator but
    // keeps inflating the numerator, yielding a nonsensical rate > 100%.
    const liveStudents = await this.prisma.students.findMany({
      // prisma-scan-allow-unbounded: a coverage rate must count the FULL live
      // student population (tenant-scoped, id-only projection) — a take cap
      // would silently skew the denominator and the rate.
      where: { tenant_id: tenantId, deleted_at: null },
      select: { id: true },
    });
    const liveIds = new Set(liveStudents.map((s) => s.id));
    const totalStudents = liveIds.size;
    const where: Prisma.immunization_recordsWhereInput = {
      tenant_id: tenantId,
    };
    if (vaccineNames?.length) where.vaccine_name = { in: vaccineNames };
    const rows = await this.prisma.immunization_records.findMany({
      // prisma-scan-allow-unbounded: tenant-scoped coverage analytics that must
      // visit every matching record to count distinct vaccinated students.
      where,
      select: { vaccine_name: true, student_id: true },
    });
    const byVaccine = new Map<string, Set<string>>();
    for (const r of rows) {
      if (!liveIds.has(r.student_id)) continue;
      if (!byVaccine.has(r.vaccine_name))
        byVaccine.set(r.vaccine_name, new Set());
      byVaccine.get(r.vaccine_name)!.add(r.student_id);
    }
    const result: Record<
      string,
      { total: number; vaccinated: number; rate: number }
    > = {};
    for (const [vaccine, students] of byVaccine) {
      const vaccinated = students.size;
      result[vaccine] = {
        total: totalStudents,
        vaccinated,
        rate: totalStudents
          ? Math.round((vaccinated / totalStudents) * 100)
          : 0,
      };
    }
    return result;
  }
}
