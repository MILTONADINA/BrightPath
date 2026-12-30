import { Injectable } from '@nestjs/common';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import { PrismaService } from '../../prisma/prisma.service';
import {
  RECORD_BOUNDARY_PAGE_MAX,
  SERIALIZABLE,
  withRecordSchema,
} from '../record-boundary-common.helper';
import { assertWriteoffProfileApproved } from './finance-writeoff-policy.helper';
import {
  WRITEOFFS_MIGRATION,
  approveWriteoff,
  listWriteoffs,
  prepareWriteoff,
  scopedWriteoff,
  writeoffView,
} from './finance-writeoff-write.helper';
import type {
  RecordBoundaryWriteoffApproveDto,
  RecordBoundaryWriteoffListQueryDto,
  RecordBoundaryWriteoffPrepareDto,
} from './dto/finance-writeoff.dto';

/**
 * Debt write-offs (FR-019, FR-020, BP-DEBT-WRITEOFF-001). Every entry point is
 * refused by the release profile before any domain read; the write paths below
 * are the bounded behaviour the operation will have once a policy and a grant
 * are approved: separate prepare and approve principals, exact Decimal in the
 * invoice currency, headroom proved under the obligation lock, and an
 * in-transaction audit row for each transition.
 */
@Injectable()
export class RecordBoundaryWriteoffService {
  constructor(private readonly prisma: PrismaService) {}

  prepare(
    actorId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    dto: RecordBoundaryWriteoffPrepareDto,
  ) {
    assertWriteoffProfileApproved();
    return withRecordSchema(WRITEOFFS_MIGRATION, () =>
      this.prisma.$transaction(
        (tx) => prepareWriteoff(tx, actorId, tenantId, scope, dto),
        SERIALIZABLE,
      ),
    );
  }

  approve(
    actorId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    writeoffId: string,
    dto: RecordBoundaryWriteoffApproveDto,
  ) {
    assertWriteoffProfileApproved();
    return withRecordSchema(WRITEOFFS_MIGRATION, () =>
      this.prisma.$transaction(
        (tx) => approveWriteoff(tx, actorId, tenantId, scope, writeoffId, dto),
        SERIALIZABLE,
      ),
    );
  }

  get(tenantId: string, scope: ActorOrganizationScope, writeoffId: string) {
    assertWriteoffProfileApproved();
    return withRecordSchema(WRITEOFFS_MIGRATION, () =>
      this.prisma.$transaction(async (tx) => {
        const row = await scopedWriteoff(tx, tenantId, scope, {
          id: writeoffId,
        });
        const approval = await tx.finance_writeoff_approvals.findFirst({
          where: {
            tenant_id: tenantId,
            organization_id: row.organization_id,
            writeoff_id: row.id,
          },
          select: { approved_by: true, approved_at: true },
        });
        return writeoffView(row, approval);
      }),
    );
  }

  list(
    tenantId: string,
    scope: ActorOrganizationScope,
    query: RecordBoundaryWriteoffListQueryDto,
  ) {
    assertWriteoffProfileApproved();
    const limit = Math.min(query.limit ?? 25, RECORD_BOUNDARY_PAGE_MAX);
    return withRecordSchema(WRITEOFFS_MIGRATION, () =>
      this.prisma.$transaction((tx) =>
        listWriteoffs(
          tx,
          tenantId,
          scope,
          query.invoice_id,
          query.after,
          limit,
        ),
      ),
    );
  }
}
