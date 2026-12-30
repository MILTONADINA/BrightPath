import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import {
  academicCalendarDate,
  optionalAcademicCalendarDate,
} from './academic-calendar-day.helper';
import {
  assertYearDatesValid,
  updateAcademicYearSafely,
} from './academic-year-write.helper';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import type { AcademicListPage } from './dto/academic-list-page.dto';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { AcademicYearCreateDto } from '../academic-versions/dto/academic-year-create.dto';
import { createAcademicYearWithIntent } from './academic-year-create-intent.helper';

@Injectable()
export class AcademicYearsService {
  constructor(private prisma: PrismaService) {}

  // R17-04: exactly one academic_years row per tenant may carry is_current=true.
  // Downstream consumers select the active year by tenant/is_current without
  // orderBy, so two current years make that lookup nondeterministic. In one transaction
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
  create(data: Prisma.academic_yearsUncheckedCreateInput) {
    // INV-TIME-008: store the calendar day written, never a UTC-shifted one.
    const row = {
      ...data,
      start_date: optionalAcademicCalendarDate(data.start_date, 'start_date'),
      end_date: optionalAcademicCalendarDate(data.end_date, 'end_date'),
    };
    assertYearDatesValid(row.start_date, row.end_date);
    if (row.is_current !== true) {
      return this.prisma.academic_years.create({ data: row });
    }
    return this.prisma.$transaction(async (tx) => {
      await tx.academic_years.updateMany({
        where: { tenant_id: row.tenant_id, is_current: true },
        data: { is_current: false },
      });
      return tx.academic_years.create({ data: row });
    });
  }

  async findAll(userId: string, page: AcademicListPage = {}) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user?.tenant_id) {
      throw new BadRequestException(
        'User not found or not associated with a tenant',
      );
    }

    // academic-12: a tenant can hold more than 100 years; serve a keyset page
    // with meta.hasMore/nextCursor so the list is never silently truncated.
    const limit = Math.min(page.limit ?? 100, 100);
    const cursor = decodeCreatedAtCursor(page.after);
    const where = { tenant_id: user.tenant_id };
    const [rows, total] = await Promise.all([
      this.prisma.academic_years.findMany({
        where,
        orderBy: [{ start_date: 'desc' }, { id: 'desc' }],
        take: limit + 1,
        ...createdAtCursorArgs(cursor),
      }),
      this.prisma.academic_years.count({ where }),
    ]);
    return toCursorPage(rows, limit, total);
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
    input: Prisma.academic_yearsUpdateInput,
  ) {
    const data: Prisma.academic_yearsUpdateInput = {
      ...input,
      ...(input.start_date !== undefined && {
        start_date: academicCalendarDate(
          input.start_date as Date | string,
          'start_date',
        ),
      }),
      ...(input.end_date !== undefined && {
        end_date: academicCalendarDate(
          input.end_date as Date | string,
          'end_date',
        ),
      }),
    };
    if (
      data.start_date === undefined &&
      data.end_date === undefined &&
      data.is_current !== true
    ) {
      await this.findOne(id, tenantId);
      return this.prisma.academic_years.update({
        where: { id, tenant_id: tenantId },
        data,
      });
    }
    return updateAcademicYearSafely(this.prisma, id, tenantId, data);
  }

  async remove(id: string, tenantId: string) {
    await this.findOne(id, tenantId);
    // Academic years anchor many retention-sensitive trees (terms/grades,
    // course offerings/LMS submissions, fees, timetables, and enrolments). A
    // hard delete can therefore never be made safe by a growing list of child
    // counts. Archive the tenant-scoped row so every historical FK is retained.
    return this.prisma.academic_years.updateMany({
      where: { id, tenant_id: tenantId },
      data: { status: 'archived', is_current: false, updated_at: new Date() },
    });
  }

  createWithIntent(
    actorId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    dto: AcademicYearCreateDto,
  ) {
    return createAcademicYearWithIntent(
      this.prisma,
      actorId,
      tenantId,
      scope,
      dto,
    );
  }
}
