import { ConflictException, Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { idempotencyFingerprint } from '../../common/idempotency-fingerprint.helper';
import { PrismaService } from '../../prisma/prisma.service';
import {
  COMM_INTENT_REUSED,
  refuseRacedWrite,
  requireCommAuthor,
  requireCommSchool,
  type CommLifecycleActor,
} from '../audiences/comm-lifecycle.helper';
import { commError } from '../audiences/comm-lifecycle-errors';
import {
  COMM_CAPABILITY_GRANTS,
  type CommCapabilityGrantSource,
} from '../outbox/comm-capability-grants';
import { quietHoursValues } from './comm-quiet-hours-rules.helper';
import type {
  CommQuietHoursDraftResponseDto,
  DraftCommQuietHoursDto,
} from './dto/comm-quiet-hours-policy.dto';

/** features/feature-09 quiet-hours lifecycle, step one: the worker never reads drafts. */
@Injectable()
export class CommQuietHoursDraftService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(COMM_CAPABILITY_GRANTS)
    private readonly grants: CommCapabilityGrantSource,
  ) {}

  async draft(
    actor: CommLifecycleActor,
    dto: DraftCommQuietHoursDto,
  ): Promise<CommQuietHoursDraftResponseDto> {
    const { tenantId, actorId } = actor;
    await requireCommSchool(this.prisma, tenantId, dto.organization_id);
    await requireCommAuthor(this.grants, actor, dto.organization_id);
    const values = quietHoursValues(dto);
    const digest = idempotencyFingerprint('comm.quiet-hours.draft', { ...dto });
    return refuseRacedWrite(
      this.prisma.$transaction(async (tx) => {
        const prior = await tx.comm_quiet_hours_policy_drafts.findFirst({
          where: { tenant_id: tenantId, intent_id: dto.intent_id },
        });
        if (prior) {
          if (prior.request_digest !== digest || prior.drafted_by !== actorId) {
            throw new ConflictException(commError(COMM_INTENT_REUSED));
          }
          return prior;
        }
        const scope = {
          tenant_id: tenantId,
          organization_id: dto.organization_id,
        };
        const version = await this.nextVersion(tx, {
          ...scope,
          channel: dto.channel,
        });
        const draft = await tx.comm_quiet_hours_policy_drafts.create({
          data: {
            ...scope,
            ...values,
            version,
            drafted_by: actorId,
            reason: dto.reason,
            intent_id: dto.intent_id,
            request_digest: digest,
          },
        });
        await tx.audit_logs.create({
          data: {
            tenant_id: tenantId,
            user_id: actorId,
            action: 'CREATE',
            resource_type: 'comm_quiet_hours_draft',
            resource_id: draft.id,
            changes: {
              event: 'comm.quiet_hours.drafted',
              organization_id: dto.organization_id,
              channel: dto.channel,
              version,
            },
            status: 'success',
          },
        });
        return draft;
      }),
    );
  }

  /** One past the highest number this school's channel has drafted or signed. */
  private async nextVersion(
    tx: Prisma.TransactionClient,
    where: { tenant_id: string; organization_id: string; channel: string },
  ): Promise<number> {
    const query = {
      where,
      orderBy: { version: 'desc' as const },
      select: { version: true },
    };
    const drafted = await tx.comm_quiet_hours_policy_drafts.findFirst(query);
    const signed = await tx.comm_quiet_hours_policies.findFirst(query);
    return Math.max(drafted?.version ?? 0, signed?.version ?? 0) + 1;
  }
}
