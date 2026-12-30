import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  SCHOOL_RECORD_AUTHORITY,
  SchoolRecordAuthority,
  SchoolScope,
} from '../release-control/governed/governed.ports';
import type { KcseDraftOptionsDto } from './dto/governed-kcse-draft-options.dto';

const SUBJECTS = 200;
const FAMILY = 'national_exam_result';

/**
 * The learners and subjects a result names, for the person who may draft one
 * at this school or the person the school named to approve it.
 */
@Injectable()
export class KcseDraftOptionsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(SCHOOL_RECORD_AUTHORITY)
    private readonly authority: SchoolRecordAuthority,
  ) {}

  async options(
    scope: SchoolScope,
    personId: string,
    query: { after?: string; limit?: number },
  ): Promise<KcseDraftOptionsDto> {
    const admitted =
      (await this.authority.canDraft(scope, personId, FAMILY)) ||
      (await this.authority.isNamedApprover(
        scope.organizationId,
        FAMILY,
        personId,
      ));
    if (!admitted) throw new NotFoundException('School not found.');
    const limit = query.limit ?? 50;
    const where = {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      deleted_at: null,
    };
    const [rows, total, subjects] = await Promise.all([
      this.prisma.students.findMany({
        where,
        select: {
          id: true,
          created_at: true,
          first_name: true,
          last_name: true,
          admission_number: true,
        },
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        take: limit + 1,
        ...createdAtCursorArgs(decodeCreatedAtCursor(query.after)),
      }),
      this.prisma.students.count({ where }),
      this.prisma.subjects.findMany({
        where: { tenant_id: scope.tenantId, is_active: true },
        select: { id: true, name: true },
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        take: SUBJECTS,
      }),
    ]);
    const page = toCursorPage(rows, limit, total);
    return {
      subjects,
      data: page.data.map((row) => ({
        id: row.id,
        name: `${row.first_name} ${row.last_name}`,
        admission_number: row.admission_number,
      })),
      meta: {
        nextCursor: page.meta.nextCursor,
        hasMore: page.meta.hasMore,
      },
    };
  }
}
