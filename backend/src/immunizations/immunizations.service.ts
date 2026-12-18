import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateImmunizationDto } from './dto/create-immunization.dto';
import { startOfTenantLocalDay } from '../common/tenant-timezone.util';
import {
  findStudentImmunizations,
  findUpcomingImmunizations,
  immunizationResponse,
} from './immunizations-read.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { assertHealthStudentAccess } from '../health/health-organization-scope.helper';
import { calculateImmunizationCoverage } from './immunizations-coverage.helper';

/**
 * Student immunization records. Tenant-scoped on every query (caller tenant,
 * never the client's) atop the immunization_records_tenant_iso RLS policy.
 * @db.Date columns are serialised to YYYY-MM-DD for the clients.
 */
@Injectable()
export class ImmunizationsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    tenantId: string,
    dto: CreateImmunizationDto,
    scope?: ActorOrganizationScope,
  ) {
    await assertHealthStudentAccess(
      this.prisma,
      tenantId,
      dto.student_id,
      scope,
    );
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
      // A later dose fulfils the earlier reminder. Retire matching obligations
      // under the same advisory lock so create + supersession are atomic.
      await tx.immunization_records.updateMany({
        where: {
          tenant_id: tenantId,
          student_id: dto.student_id,
          vaccine_name: dto.vaccine_name,
          next_dose_date: { not: null, gte: administrationDate },
          administration_date: { lte: administrationDate },
          ...(doseNumber == null
            ? { NOT: { administration_date: administrationDate } }
            : {
                OR: [
                  { dose_number: { lt: doseNumber } },
                  { dose_number: null },
                ],
              }),
        },
        data: { next_dose_date: null, updated_at: new Date() },
      });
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
    return immunizationResponse(row);
  }

  async findByStudent(
    tenantId: string,
    studentId: string,
    limit?: number,
    after?: string,
    scope?: ActorOrganizationScope,
  ) {
    await assertHealthStudentAccess(this.prisma, tenantId, studentId, scope);
    return findStudentImmunizations(
      this.prisma,
      tenantId,
      studentId,
      limit,
      after,
    );
  }

  async verify(tenantId: string, id: string, scope?: ActorOrganizationScope) {
    const found = await this.prisma.immunization_records.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true, student_id: true },
    });
    if (!found) throw new NotFoundException(`Immunization ${id} not found`);
    await assertHealthStudentAccess(
      this.prisma,
      tenantId,
      found.student_id,
      scope,
    );
    const row = await this.prisma.immunization_records.update({
      where: { id, tenant_id: tenantId },
      data: { verified: true, updated_at: new Date() },
    });
    return immunizationResponse(row);
  }

  /** Vaccinations whose next dose falls within the next `daysAhead` days. */
  async upcoming(
    tenantId: string,
    daysAhead = 30,
    limit?: number,
    after?: string,
    scope?: ActorOrganizationScope,
  ) {
    // next_dose_date is @db.Date: anchor the window at the tenant-local
    // start-of-day, not server-UTC midnight (`setUTCHours`), which for a UTC+
    // tenant near midnight would include/exclude the wrong calendar day.
    const start = await startOfTenantLocalDay(this.prisma, tenantId);
    const end = new Date(start);
    end.setUTCDate(end.getUTCDate() + daysAhead);
    return findUpcomingImmunizations(
      this.prisma,
      tenantId,
      start,
      end,
      limit,
      after,
      scope,
    );
  }

  /** Per-vaccine coverage: vaccinated distinct students over total students. */
  coverage(
    tenantId: string,
    vaccineNames?: string[],
    scope?: ActorOrganizationScope,
  ) {
    return calculateImmunizationCoverage(
      this.prisma,
      tenantId,
      vaccineNames,
      scope,
    );
  }
}
