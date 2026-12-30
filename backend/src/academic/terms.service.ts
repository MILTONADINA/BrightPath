import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { requireTenantId } from '../common/require-tenant-id';
import { Prisma } from '@prisma/client';
import { refuseDerivedRow } from '../common/academic-derived-row.helper';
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
import { requireCallerId } from './require-caller-id.helper';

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
      where: { id: requireCallerId(userId, BadRequestException) },
      select: { tenant_id: true },
    });

    if (!user?.tenant_id) {
      throw new BadRequestException(
        'User not found or not associated with a tenant',
      );
    }

    // A retired term is history, not a choice (BM-230).
    const where: Prisma.termsWhereInput = {
      tenant_id: user.tenant_id,
      retired_at: null,
    };
    if (academicYearId) {
      where.academic_year_id = academicYearId;
    }

    // Newest terms first, so a capped page can only drop the oldest history.
    const limit = Math.min(Math.max(page.limit ?? 100, 1), 100);
    const cursor = decodeCreatedAtCursor(page.after);
    const [rows, total] = await Promise.all([
      this.prisma.terms.findMany({
        where,
        orderBy: [{ start_date: 'desc' }, { id: 'desc' }],
        take: limit + 1,
        ...createdAtCursorArgs(cursor),
      }),
      this.prisma.terms.count({ where }),
    ]);
    return toCursorPage(rows, limit, total);
  }

  async findOne(id: string, tenantId: string) {
    // INV-TENANCY-001: an undefined tenant_id filter is dropped by Prisma.
    requireTenantId(tenantId);
    const term = await this.prisma.terms.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!term) {
      throw new NotFoundException('Term not found');
    }
    return term;
  }

  async update(id: string, tenantId: string, data: Prisma.termsUpdateInput) {
    requireTenantId(tenantId);
    if (
      data.start_date === undefined &&
      data.end_date === undefined &&
      data.is_current !== true
    ) {
      const term = await this.findOne(id, tenantId);
      refuseDerivedRow(term.source_calendar_organization_id);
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
