/** Feature 55 GR-06 (audit J198): the product writer of webhook retention. */
import { Inject, Injectable, Optional } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  PLATFORM_OPERATOR_AUTHORITY,
  PlatformOperatorAuthority,
  REFUSING_PLATFORM_OPERATOR,
} from '../release-control/governed/governed.ports';
import { GovernedRecords } from '../release-control/governed/governed-records.service';
import type { DraftRow } from '../release-control/governed/governed.stores';
import type { DraftWebhookRetentionDto } from './dto/governed-webhook-retention.dto';
import { GovernedPlatformPolicy } from './governed-platform-policy';
import {
  contentGuard,
  isCount,
  isText,
  storedContent,
} from '../release-control/governed/governed.content';

const isWebhookRetentionContent = contentGuard<DraftWebhookRetentionDto>({
  outboxRetentionDays: isCount,
  historyRetentionDays: isCount,
  decisionRef: isText,
});

@Injectable()
export class WebhookRetentionPoliciesService extends GovernedPlatformPolicy {
  protected readonly family = 'webhook_retention';

  constructor(
    records: GovernedRecords,
    @Optional()
    @Inject(PLATFORM_OPERATOR_AUTHORITY)
    operators: PlatformOperatorAuthority = REFUSING_PLATFORM_OPERATOR,
  ) {
    super(records, operators);
  }

  draft(actorId: string, intentId: string, dto: DraftWebhookRetentionDto) {
    return this.draftVersion(actorId, intentId, 'default', {
      outboxRetentionDays: dto.outboxRetentionDays,
      historyRetentionDays: dto.historyRetentionDays,
      decisionRef: dto.decisionRef,
    });
  }

  protected async project(tx: Prisma.TransactionClient, draft: DraftRow) {
    const content = storedContent(draft.content, isWebhookRetentionContent);
    const last = await tx.webhook_retention_policies.findFirst({
      orderBy: { version: 'desc' },
      select: { version: true },
    });
    await tx.webhook_retention_policies.create({
      data: {
        version: (last?.version ?? 0) + 1,
        outbox_retention_days: content.outboxRetentionDays,
        history_retention_days: content.historyRetentionDays,
        decision_ref: content.decisionRef,
        approved_at: new Date(),
      },
    });
  }
}
