/** Feature 55 GR-06 (audit J202): the product writer of job retention. */
import { Inject, Injectable, Optional } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  PLATFORM_OPERATOR_AUTHORITY,
  PlatformOperatorAuthority,
  REFUSING_PLATFORM_OPERATOR,
} from '../release-control/governed/governed.ports';
import { GovernedRecords } from '../release-control/governed/governed-records.service';
import type { DraftRow } from '../release-control/governed/governed.stores';
import type { DraftJobRetentionDto } from './dto/governed-job-retention.dto';
import { GovernedPlatformPolicy } from './governed-platform-policy';
import {
  contentGuard,
  isCount,
  isText,
  storedContent,
} from '../release-control/governed/governed.content';

const isJobRetentionContent = contentGuard<DraftJobRetentionDto>({
  queue: isText,
  completedRetentionDays: isCount,
  terminalRetentionDays: isCount,
  effectiveAt: isText,
  reason: isText,
});

@Injectable()
export class JobRetentionPoliciesService extends GovernedPlatformPolicy {
  protected readonly family = 'job_retention';

  constructor(
    records: GovernedRecords,
    @Optional()
    @Inject(PLATFORM_OPERATOR_AUTHORITY)
    operators: PlatformOperatorAuthority = REFUSING_PLATFORM_OPERATOR,
  ) {
    super(records, operators);
  }

  draft(actorId: string, intentId: string, dto: DraftJobRetentionDto) {
    return this.draftVersion(actorId, intentId, dto.queue, {
      queue: dto.queue,
      completedRetentionDays: dto.completedRetentionDays,
      terminalRetentionDays: dto.terminalRetentionDays,
      effectiveAt: dto.effectiveAt,
      reason: dto.reason,
    });
  }

  protected async project(tx: Prisma.TransactionClient, draft: DraftRow) {
    const content = storedContent(draft.content, isJobRetentionContent);
    const last = await tx.job_retention_policies.findFirst({
      where: { queue: content.queue },
      orderBy: { version: 'desc' },
      select: { version: true },
    });
    await tx.job_retention_policies.create({
      data: {
        queue: content.queue,
        version: (last?.version ?? 0) + 1,
        completed_retention_days: content.completedRetentionDays,
        terminal_retention_days: content.terminalRetentionDays,
        effective_at: new Date(content.effectiveAt),
        reason: content.reason,
        created_by: draft.drafted_by,
      },
    });
  }
}
