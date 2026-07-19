import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class TermsService {
  constructor(private prisma: PrismaService) {}

  /**
   * Shared create+update invariant: a term's [start, end) must be a valid
   * forward range AND fall entirely within its parent academic year's window.
   * Extracted so update() cannot drift from create() (R-update-invariant).
   * No-op when either date is absent (partial term with no dates yet).
   */
  private assertTermDatesValid(
    start: Date | string | null | undefined,
    end: Date | string | null | undefined,
    academicYear: { start_date: Date; end_date: Date },
  ) {
    if (!start || !end) return;
    const termStart = new Date(start);
    const termEnd = new Date(end);
    const yearStart = new Date(academicYear.start_date);
    const yearEnd = new Date(academicYear.end_date);

    if (termStart >= termEnd) {
      throw new BadRequestException('Term start date must be before end date');
    }

    if (termStart < yearStart || termEnd > yearEnd) {
      throw new BadRequestException(
        `Term dates must be within academic year (${academicYear.start_date.toISOString().split('T')[0]} to ${academicYear.end_date.toISOString().split('T')[0]})`,
      );
    }
  }

  async create(data: Prisma.termsUncheckedCreateInput) {
    // Validate academic year exists and get boundaries
    const academicYear = await this.prisma.academic_years.findFirst({
      where: { id: data.academic_year_id, tenant_id: data.tenant_id },
    });
    if (!academicYear) {
      throw new NotFoundException('Academic year not found');
    }

    // Validate term dates within academic year
    if (data.start_date && data.end_date) {
      const termStart = new Date(data.start_date);
      const termEnd = new Date(data.end_date);

      this.assertTermDatesValid(termStart, termEnd, academicYear);

      // Check for overlapping terms
      const overlapping = await this.prisma.terms.findFirst({
        where: {
          academic_year_id: data.academic_year_id,
          tenant_id: data.tenant_id,
          AND: [
            { start_date: { lte: termEnd } },
            { end_date: { gte: termStart } },
          ],
        },
      });

      if (overlapping) {
        throw new ConflictException(
          `Term overlaps with existing term: ${overlapping.name}`,
        );
      }
    }

    // R17-04 (mirrors AcademicYearsService): exactly one term per tenant may be
    // is_current. Consumers use findFirst({ tenant_id, is_current:true }) with no
    // orderBy, so a 2nd is nondeterministic; activation is made atomic below.
    if (data.is_current !== true) {
      return this.prisma.terms.create({ data });
    }
    return this.prisma.$transaction(async (tx) => {
      await tx.terms.updateMany({
        where: { tenant_id: data.tenant_id, is_current: true },
        data: { is_current: false },
      });
      return tx.terms.create({ data });
    });
  }

  async findAll(userId: string, academicYearId?: string) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user?.tenant_id) {
      throw new BadRequestException(
        'User not found or not associated with a tenant',
      );
    }

    const where: Prisma.termsWhereInput = { tenant_id: user.tenant_id };
    if (academicYearId) {
      where.academic_year_id = academicYearId;
    }

    return this.prisma.terms.findMany({
      where,
      orderBy: { start_date: 'asc' },
      take: 100,
    });
  }

  async findOne(id: string, tenantId: string) {
    const term = await this.prisma.terms.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!term) {
      throw new NotFoundException('Term not found');
    }
    return term;
  }

  async update(id: string, tenantId: string, data: Prisma.termsUpdateInput) {
    const existing = await this.findOne(id, tenantId);

    // If dates are being updated, validate overlap (excluding self)
    const newStart = data.start_date
      ? new Date(data.start_date as string)
      : existing.start_date;
    const newEnd = data.end_date
      ? new Date(data.end_date as string)
      : existing.end_date;

    // Re-run the create-path date invariant on the merged dates: forward range
    // AND within the (immutable) parent academic year, so a PATCH cannot bypass
    // create()'s guard by pushing dates outside the year window.
    const academicYear = await this.prisma.academic_years.findFirst({
      where: { id: existing.academic_year_id, tenant_id: tenantId },
    });
    if (!academicYear) {
      throw new NotFoundException('Academic year not found');
    }
    this.assertTermDatesValid(newStart, newEnd, academicYear);

    const overlapping = await this.prisma.terms.findFirst({
      where: {
        academic_year_id: existing.academic_year_id,
        tenant_id: tenantId,
        id: { not: id },
        AND: [{ start_date: { lte: newEnd } }, { end_date: { gte: newStart } }],
      },
    });

    if (overlapping) {
      throw new ConflictException(
        `Term overlaps with existing term: ${overlapping.name}`,
      );
    }

    // R17-04: marking this term current atomically unsets the tenant's OTHER
    // current terms so exactly one remains (mirrors create()).
    if (data?.is_current === true) {
      return this.prisma.$transaction(async (tx) => {
        await tx.terms.updateMany({
          where: { tenant_id: tenantId, is_current: true, id: { not: id } },
          data: { is_current: false },
        });
        return tx.terms.update({ where: { id }, data });
      });
    }
    return this.prisma.terms.update({ where: { id }, data });
  }

  async remove(id: string, tenantId: string) {
    await this.findOne(id, tenantId);
    // R9-10: terms has no deleted_at (hard-delete only) and grades.term_id is
    // onDelete: Cascade, so a bare deleteMany would silently cascade-wipe every
    // grade/enrollment/invoice for the term — bypassing the grades soft-delete
    // invariant. Block the delete when dependent academic records exist.
    const [grades, enrollments, invoices] = await Promise.all([
      this.prisma.grades.count({ where: { term_id: id, tenant_id: tenantId } }),
      this.prisma.student_enrollments.count({
        where: { term_id: id, tenant_id: tenantId },
      }),
      this.prisma.invoices.count({
        where: { term_id: id, tenant_id: tenantId },
      }),
    ]);
    const dependents = grades + enrollments + invoices;
    if (dependents > 0) {
      throw new ConflictException(
        `Cannot delete term: ${dependents} dependent record(s) (grades, enrollments or invoices) reference it. Archive or remove those first.`,
      );
    }
    return this.prisma.terms.deleteMany({ where: { id, tenant_id: tenantId } });
  }
}
