import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import {
  createTermSafely,
  updateTermSafely,
} from './academic-term-write.helper';
import { deleteTermSafely } from './academic-delete-guard';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import type { AcademicListPage } from './dto/academic-list-page.dto';
import { readListSnapshot, scopeDigest } from '../common/list-snapshot.helper';

@Injectable()
export class TermsService {
  constructor(private prisma: PrismaService) {}

  async create(data: Prisma.termsUncheckedCreateInput) {
    return createTermSafely(this.prisma, data);
  }

  async findAll(
    userId: string,
    academicYearId?: string,
    page: AcademicListPage = {},
  ) {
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

    // Newest terms first, so a capped page can only drop the oldest history.
    const limit = Math.min(Math.max(page.limit ?? 100, 1), 100);
    const cursor = decodeCreatedAtCursor(page.after);
    // US-52.1 / FR-001 / FR-002: rows and cohort count share one snapshot.
    const { value, as_of } = await readListSnapshot(this.prisma, async (tx) => {
      const [rows, count] = await Promise.all([
        tx.terms.findMany({
          where,
          orderBy: [{ start_date: 'desc' }, { id: 'desc' }],
          take: limit + 1,
          ...createdAtCursorArgs(cursor),
        }),
        tx.terms.count({ where }),
      ]);
      return { rows, count };
    });
    const termsPage = toCursorPage(value.rows, limit, value.count);
    return {
      ...termsPage,
      meta: {
        ...termsPage.meta,
        cohort_total: value.count,
        page_count: termsPage.data.length,
        completeness: 'SNAPSHOT' as const,
        as_of,
        scope_digest: scopeDigest({ where }),
      },
    };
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
    if (
      data.start_date === undefined &&
      data.end_date === undefined &&
      data.is_current !== true
    ) {
      await this.findOne(id, tenantId);
      return this.prisma.terms.update({
        where: { id, tenant_id: tenantId },
        data,
      });
    }
    return updateTermSafely(this.prisma, id, tenantId, data);
  }

  async remove(id: string, tenantId: string) {
    await this.findOne(id, tenantId);
    return deleteTermSafely(this.prisma, id, tenantId);
  }
}
