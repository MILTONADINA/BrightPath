import { Logger } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import type { AuditSearchScope } from './audit-search.service';
import {
  assertPageIntegrity,
  type AuditIntegrityVerdictSource,
} from './audit-integrity-verdict.helper';
import type {
  CursorBinding,
  PageConsistency,
  PageMeta,
} from '../common/page-consistency.helper';

/**
 * Feature 37 Security/Observability: reads of audit are themselves audited
 * (scope class, filter digest, result count class), never with filter values,
 * ids of the facts returned, or payload.
 */
export function resultCountClass(count: number): string {
  if (count === 0) return '0';
  if (count <= 25) return '1-25';
  return '26-100';
}

const logger = new Logger('AuditSearchRead');

export async function recordAuditSearchRead(
  prisma: PrismaService,
  scope: AuditSearchScope,
  principalId: string,
  fact: {
    queryDigest: string;
    consistency: PageConsistency;
    resultCount: number;
  },
): Promise<void> {
  const changes = {
    scope_class: scope.operator ? 'PLATFORM_CONTROL_PLANE' : 'SCHOOL',
    filter_digest: fact.queryDigest,
    consistency: fact.consistency,
    result_count_class: resultCountClass(fact.resultCount),
  };
  if (!scope.tenantId) {
    // audit_logs.tenant_id is NOT NULL; the global operator has no tenant.
    // The control-plane read is logged structurally (open question O-37-A).
    logger.log(JSON.stringify({ message: 'AUDIT_SEARCH', ...changes }));
    return;
  }
  // Awaited and not swallowed: an unrecorded audit read discloses nothing.
  await prisma.audit_logs.create({
    data: {
      tenant_id: scope.tenantId,
      user_id: principalId,
      action: 'audit.search',
      resource_type: 'audit_search',
      changes,
      status: 'success',
    },
  });
}

/** Integrity verdict first (deny without rows), then the read audit, then the page. */
export async function finalizeAuditSearchPage<T extends { id: string }>(
  deps: { prisma: PrismaService; integrity: AuditIntegrityVerdictSource },
  ctx: {
    scope: AuditSearchScope;
    principalId: string;
    binding: CursorBinding;
    page: { data: T[]; meta: PageMeta };
  },
) {
  const integrity = await assertPageIntegrity(
    deps.integrity,
    ctx.page.data.map((row) => row.id),
  );
  await recordAuditSearchRead(deps.prisma, ctx.scope, ctx.principalId, {
    queryDigest: ctx.binding.queryDigest,
    consistency: ctx.binding.consistency,
    resultCount: ctx.page.data.length,
  });
  return { data: ctx.page.data, meta: { ...ctx.page.meta, integrity } };
}
