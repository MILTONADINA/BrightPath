import { NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { isUUID } from 'class-validator';
import { retentionIntent } from './retention-intent.helper';
import type { Prisma } from '@prisma/client';
import { beforeWrite } from '../common/errors/before-write.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { schoolGrantActor } from '../common/school-grant-actor.helper';
import type { SyncRetainedReportCreateDto } from './dto/sync-retained-report-create.dto';
import type { RetainedReportAudit } from './retained-report-audit.port';
import { lockStillHolding } from './retention-rule.helper';
import { retainedReportView } from './sync-retained-report.service';

/** Both grants a kept report needs, as the two route guards ask them. */
const KEEP = ['reports.retained.read', 'finance.export.retrieve'];
const DAY_MS = 86_400_000;

/**
 * J203/BM-345 (FR-032): under the school's grant lock the two grants and the
 * live rule are read again in the transaction that writes. The rule sets the
 * expiry and its version is stored. An intent sent again answers the report it
 * kept; the same intent with other content is refused. A refusal before the
 * first write carries provenNoEffect.
 */
export async function keepRetainedReport(
  tx: Prisma.TransactionClient,
  audit: RetainedReportAudit,
  dto: SyncRetainedReportCreateDto,
  actor: ReturnType<typeof schoolGrantActor>,
  schoolId: string,
) {
  const now = await lockStillHolding(tx, actor, schoolId, KEEP);
  const intent = await retentionIntent(tx, actor, schoolId, 'keep', dto);
  const at = { tenant_id: actor.tenantId, organization_id: schoolId };
  if (intent.prior)
    return beforeWrite(async () => {
      const kept = await tx.sync_retained_reports.findFirst({
        where: {
          ...at,
          principal_id: actor.userId,
          id: intent.prior,
          report_kind: dto.report_kind,
          as_of_identity: dto.as_of_identity,
        },
      });
      if (!kept) throw new NotFoundException();
      return retainedReportView(kept, now);
    });
  const { rule, source } = await beforeWrite(async () => {
    const rule = await tx.sync_retention_rules.findFirst({
      where: { ...at, state: 'live' },
    });
    if (!rule)
      throw new DomainException(
        ErrorCode.RELEASE_OPERATION_DISABLED,
        'Not available: the school has no published retention rule.',
        {
          operation: 'sync.retained-report.create',
          reason: 'COUNSEL_POLICY_REQUIRED',
        },
      );
    if (!isUUID(dto.as_of_identity)) throw new NotFoundException();
    const source = await tx.finance_exports.findFirst({
      where: {
        ...at,
        id: dto.as_of_identity,
        created_by: actor.userId,
        revoked_at: null,
        download_expires_at: { gt: now },
      },
      select: { as_of: true },
    });
    if (!source) throw new NotFoundException('Export not available');
    return { rule, source };
  });
  const id = randomUUID();
  await intent.record(id);
  const row = await tx.sync_retained_reports.create({
    data: {
      id,
      tenant_id: actor.tenantId,
      organization_id: schoolId,
      principal_id: actor.userId,
      report_kind: dto.report_kind,
      as_of_identity: dto.as_of_identity,
      as_of_observed_at: source.as_of,
      expires_at: new Date(now.getTime() + rule.period_days * DAY_MS),
      retention_rule_version: rule.version,
      intent_id: dto.intent_id,
    },
  });
  await audit.logAwait(
    {
      tenantId: actor.tenantId,
      schoolId,
      userId: actor.userId,
      action: 'CREATE',
      resourceType: 'sync.retained_report',
      resourceId: row.id,
    },
    { tx },
  );
  return retainedReportView(row, now);
}
