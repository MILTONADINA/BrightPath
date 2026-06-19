import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class AcademicYearsService {
  constructor(private prisma: PrismaService) {}

  // R17-04: exactly one academic_years row per tenant may carry is_current=true.
  // Downstream consumers select the active year via
  // findFirst({ tenant_id, is_current: true }) with no orderBy
  // (boarding-allocations, prefect, subject-combination,
  // activities-participation), so a second current year makes that lookup
  // nondeterministic. Activation is therefore made atomic: in one $transaction
  // we unset is_current on the tenant's other years, then write the target.
  //
  // R74-15: the $transaction is correct for the common case, but under
  // read-committed two concurrent activations can interleave (each unsets the
  // OTHER's not-yet-committed row) and both end up current. The durable,
  // race-proof backstop is the OWNER-GATED partial unique index
  //   academic_years_one_current_per_tenant (tenant_id) WHERE is_current = true
  // (see supabase/migrations/<ts>_r74_race_unique_indexes.sql). Once it exists,
  // the losing transaction fails with P2002 instead of producing a second
  // current year — no client logic change required.
  // R92: shared create+update date invariant — a year's [start, end) must be a
  // forward range. Without it, both create() and update() admitted end < start.
  // Mirrors TermsService.assertTermDatesValid; no-op when either date is absent.
  private assertYearDatesValid(
    start: Date | string | null | undefined,
    end: Date | string | null | undefined,
  ) {
    if (!start || !end) return;
    if (new Date(end) < new Date(start)) {
      throw new BadRequestException(
        'Academic year end date must not be before start date',
      );
    }
  }

  create(data: Prisma.academic_yearsUncheckedCreateInput) {
    this.assertYearDatesValid(data.start_date, data.end_date);
    if (data.is_current !== true) {
      return this.prisma.academic_years.create({ data });
    }
    return this.prisma.$transaction(async (tx) => {
      await tx.academic_years.updateMany({
        where: { tenant_id: data.tenant_id, is_current: true },
        data: { is_current: false },
      });
      return tx.academic_years.create({ data });
    });
  }

  async findAll(userId: string) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user?.tenant_id) {
      throw new BadRequestException(
        'User not found or not associated with a tenant',
      );
    }

    return this.prisma.academic_years.findMany({
      where: { tenant_id: user.tenant_id },
      orderBy: { start_date: 'desc' },
      take: 100,
    });
  }

  async findOne(id: string, tenantId: string) {
    const year = await this.prisma.academic_years.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!year) {
      throw new NotFoundException('Academic year not found');
    }
    return year;
  }

  async update(
    id: string,
    tenantId: string,
    data: Prisma.academic_yearsUpdateInput,
  ) {
    const existing = await this.findOne(id, tenantId);
    // R92: re-run the create-path date invariant on the MERGED dates so a PATCH
    // cannot push a year into an inverted (end < start) window.
    const mergedStart =
      data.start_date !== undefined
        ? (data.start_date as Date | string)
        : existing.start_date;
    const mergedEnd =
      data.end_date !== undefined
        ? (data.end_date as Date | string)
        : existing.end_date;
    this.assertYearDatesValid(mergedStart, mergedEnd);
    // R17-04: when this update marks the year current, atomically unset the
    // is_current flag on every OTHER year in the tenant so exactly one remains
    // current (mirrors create()).
    if (data?.is_current === true) {
      return this.prisma.$transaction(async (tx) => {
        await tx.academic_years.updateMany({
          where: { tenant_id: tenantId, is_current: true, id: { not: id } },
          data: { is_current: false },
        });
        return tx.academic_years.update({ where: { id }, data });
      });
    }
    return this.prisma.academic_years.update({ where: { id }, data });
  }

  async remove(id: string, tenantId: string) {
    await this.findOne(id, tenantId);
    // R9-10: academic_years has no deleted_at (hard-delete only) and its FKs
    // (terms.academic_year_id, student_enrollments.academic_year_id, ...) are
    // onDelete: Cascade — deleting a year cascade-wipes its terms, which in turn
    // cascade-wipe every grade for the period, defeating the grades soft-delete
    // invariant. Block the delete when dependent academic records exist.
    const [terms, enrollments, invoices] = await Promise.all([
      this.prisma.terms.count({
        where: { academic_year_id: id, tenant_id: tenantId },
      }),
      this.prisma.student_enrollments.count({
        where: { academic_year_id: id, tenant_id: tenantId },
      }),
      this.prisma.invoices.count({
        where: { academic_year_id: id, tenant_id: tenantId },
      }),
    ]);
    const dependents = terms + enrollments + invoices;
    if (dependents > 0) {
      throw new ConflictException(
        `Cannot delete academic year: ${dependents} dependent record(s) (terms, enrollments or invoices) reference it. Remove those first.`,
      );
    }
    return this.prisma.academic_years.deleteMany({
      where: { id, tenant_id: tenantId },
    });
  }
}
