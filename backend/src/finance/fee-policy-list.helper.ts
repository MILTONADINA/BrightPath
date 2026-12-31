import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import { PrismaService } from '../prisma/prisma.service';
import { FeePolicyListQueryDto } from './dto/fee-policy.dto';
import { feePolicyReadScopeWhere } from './fee-policy-scope.helper';
import { withDraftPreview } from './fee-policy-lines.helper';
import { withTermChoices } from './fee-policy-term-choices.helper';
import { billingNotes } from './fee-policy-notes.helper';
import {
  FEE_POLICY_NAMES_INCLUDE,
  withFeePolicyNames,
} from './fee-policy-names.helper';

/** Tenant- and scope-predicated keyset page of fee policy rows (max 100 per page). */
export async function listFeePolicyPage(
  prisma: PrismaService,
  query: FeePolicyListQueryDto,
  scope: ActorOrganizationScope | undefined,
  tenantId: string,
) {
  const limit = Math.min(Math.max(1, Number(query.limit) || 25), 100); // justified: page size, not money.
  const cursor = decodeCreatedAtCursor(query.after);
  const where: Prisma.fee_policy_versionsWhereInput = {
    tenant_id: tenantId,
    ...(query.academic_year_id
      ? { academic_year_id: query.academic_year_id }
      : {}),
    ...(query.status ? { status: query.status } : {}),
    ...feePolicyReadScopeWhere(scope),
  };
  // Not `$transaction([...])`: a cursor lookup precedes the page read.
  const [rows, total] = await Promise.all([
    prisma.fee_policy_versions.findMany({
      where,
      take: limit + 1,
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      ...createdAtCursorArgs(cursor),
      include: FEE_POLICY_NAMES_INCLUDE,
    }),
    prisma.fee_policy_versions.count({ where }),
  ]);
  const page = toCursorPage(rows, limit, total);
  const shown = await withDraftPreview(prisma, tenantId, page.data);
  return {
    ...page,
    data: shown.map((row) => withFeePolicyNames(row, scope, tenantId)),
  };
}

/** One version in the caller's read scope, a draft with its preview lines. */
export async function readFeePolicy(
  prisma: PrismaService,
  id: string,
  scope: ActorOrganizationScope | undefined,
  tenantId: string,
) {
  const row = await prisma.fee_policy_versions.findFirst({
    where: { id, tenant_id: tenantId, ...feePolicyReadScopeWhere(scope) },
    include: FEE_POLICY_NAMES_INCLUDE,
  });
  if (!row) throw new NotFoundException('Fee policy not found');
  const [shown] = await withDraftPreview(prisma, tenantId, [row]);
  const offered = await withTermChoices(prisma, tenantId, shown);
  const named = await withFeePolicyNames(offered, scope, tenantId);
  const notes = await billingNotes(prisma, tenantId, row);
  return notes.length ? { ...named, billing_notes: notes } : named;
}
