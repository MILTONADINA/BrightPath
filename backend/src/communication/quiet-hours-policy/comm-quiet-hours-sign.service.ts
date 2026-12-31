import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { comm_quiet_hours_policy_drafts, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  assertSecondPerson,
  COMM_SCHOOL_APPROVERS,
  requireNamedCommApprover,
  type CommSchoolApprovers,
} from '../audiences/comm-approver.port';
import {
  COMM_INTENT_REUSED,
  refuseRacedWrite,
  requireCommSchool,
  type CommLifecycleActor,
} from '../audiences/comm-lifecycle.helper';
import { commError } from '../audiences/comm-lifecycle-errors';
import { refuseInvalidQuietHours } from './comm-quiet-hours-rules.helper';
import { quietHoursPolicyViews } from './comm-quiet-hours-view.helper';
import type {
  CommQuietHoursPolicyResponseDto,
  SignCommQuietHoursDto,
} from './dto/comm-quiet-hours-policy.dto';

export const COMM_QUIET_HOURS_DRAFT_NOT_FOUND =
  'COMM_QUIET_HOURS_DRAFT_NOT_FOUND';
export const COMM_QUIET_HOURS_ALREADY_SIGNED =
  'COMM_QUIET_HOURS_ALREADY_SIGNED';
export const COMM_QUIET_HOURS_STALE_VERSION = 'COMM_QUIET_HOURS_STALE_VERSION';

/** features/feature-09 quiet-hours lifecycle, step two: a second, named person signs. */
@Injectable()
export class CommQuietHoursSignService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(COMM_SCHOOL_APPROVERS)
    private readonly approvers: CommSchoolApprovers,
  ) {}

  async sign(
    actor: CommLifecycleActor,
    draftId: string,
    dto: SignCommQuietHoursDto,
  ): Promise<CommQuietHoursPolicyResponseDto> {
    const { tenantId, actorId } = actor;
    await requireCommSchool(this.prisma, tenantId, dto.organization_id);
    const scope = { tenant_id: tenantId, organization_id: dto.organization_id };
    return refuseRacedWrite(
      this.prisma.$transaction(async (tx) => {
        // On the writing transaction: a nomination withdrawn first refuses.
        await requireNamedCommApprover(
          this.approvers,
          dto.organization_id,
          'communication.quiet_hours',
          actorId,
          tx,
        );
        const now = new Date();
        const prior = await tx.comm_quiet_hours_policies.findFirst({
          where: { tenant_id: tenantId, sign_intent_id: dto.intent_id },
        });
        if (prior) {
          if (
            prior.draft_id !== draftId ||
            prior.signed_off_by !== actorId ||
            prior.sign_reason !== dto.reason ||
            prior.organization_id !== dto.organization_id
          ) {
            throw new ConflictException(commError(COMM_INTENT_REUSED));
          }
          return (await quietHoursPolicyViews(tx, [prior], now))[0];
        }
        const draft = await tx.comm_quiet_hours_policy_drafts.findFirst({
          where: { id: draftId, ...scope },
        });
        if (!draft) {
          throw new NotFoundException(
            commError(COMM_QUIET_HOURS_DRAFT_NOT_FOUND),
          );
        }
        assertSecondPerson(actorId, draft.drafted_by);
        const signed = await this.write(tx, actorId, draft, dto, now);
        return (await quietHoursPolicyViews(tx, [signed], now))[0];
      }),
    );
  }

  private async write(
    tx: Prisma.TransactionClient,
    actorId: string,
    draft: comm_quiet_hours_policy_drafts,
    dto: SignCommQuietHoursDto,
    now: Date,
  ) {
    const scope = {
      tenant_id: draft.tenant_id,
      organization_id: draft.organization_id,
    };
    const latest = await tx.comm_quiet_hours_policies.findFirst({
      where: { ...scope, channel: draft.channel },
      orderBy: { version: 'desc' },
      select: { version: true, draft_id: true },
    });
    if (latest && latest.draft_id === draft.id) {
      throw new ConflictException(commError(COMM_QUIET_HOURS_ALREADY_SIGNED));
    }
    if (latest && latest.version >= draft.version) {
      throw new ConflictException(commError(COMM_QUIET_HOURS_STALE_VERSION));
    }
    if (draft.effective_to && draft.effective_to <= now) {
      refuseInvalidQuietHours();
    }
    const policy = await tx.comm_quiet_hours_policies.create({
      data: {
        ...scope,
        channel: draft.channel,
        version: draft.version,
        window_kind: draft.window_kind,
        start_minute: draft.start_minute,
        end_minute: draft.end_minute,
        timezone: draft.timezone,
        effective_from: draft.effective_from,
        effective_to: draft.effective_to,
        signed_off_by: actorId,
        signed_off_at: now,
        draft_id: draft.id,
        sign_reason: dto.reason,
        sign_intent_id: dto.intent_id,
      },
    });
    await tx.audit_logs.create({
      data: {
        tenant_id: draft.tenant_id,
        user_id: actorId,
        action: 'CREATE',
        resource_type: 'comm_quiet_hours_policy',
        resource_id: policy.id,
        changes: {
          event: 'comm.quiet_hours.signed',
          organization_id: draft.organization_id,
          draft_id: draft.id,
          channel: draft.channel,
          version: draft.version,
        },
        status: 'success',
      },
    });
    return policy;
  }
}
