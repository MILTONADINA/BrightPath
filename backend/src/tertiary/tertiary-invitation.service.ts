import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { TertiaryInviteAlumniDto } from './dto/tertiary-graduation.dto';
import { addDays } from './tertiary-case.helper';
import {
  auditTertiary,
  auditTertiaryRefusal,
  createIdempotent,
  tertiaryClock,
} from './tertiary-db.helper';
import {
  isAlumniInvitationPolicyBody,
  policyUnusable,
} from './tertiary-policy-narrow.helper';
import { requireTransitionPolicies } from './tertiary-policy-store.helper';
import {
  resolveTertiaryCtx,
  scopeWhere,
  tertiaryNotFound,
  type TertiaryActor,
  type TertiaryCtx,
} from './tertiary-scope.helper';

export const INVITATION_SELECT = {
  id: true,
  award_id: true,
  purpose: true,
  recipient_kind: true,
  recipient_ref: true,
  channel: true,
  state: true,
  expires_at: true,
} as const;

export function invitationView(
  row: {
    id: string;
    award_id: string;
    purpose: string;
    channel: string;
    state: string;
    expires_at: Date;
  },
  replayed: boolean,
) {
  return {
    id: row.id,
    award_id: row.award_id,
    purpose: row.purpose,
    channel: row.channel,
    state: row.state,
    expires_at: row.expires_at.toISOString(),
    replayed,
  };
}

/**
 * Alumni invitations (FR-013): offered only for a purpose, recipient kind and
 * channel the approved alumni policy names. An invitation publishes no
 * profile, changes no academic record and grants no directory, mentorship or
 * fundraising access - ignoring, expiry or decline create nothing. A
 * withdrawal before dispatch always wins (dispatch re-decides the state).
 */
@Injectable()
export class TertiaryInvitationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async invite(actor: TertiaryActor, dto: TertiaryInviteAlumniDto) {
    const ctx = await resolveTertiaryCtx(
      this.prisma,
      actor,
      dto.organization_id,
    );
    const { row, replayed } = await createIdempotent({
      find: () =>
        this.prisma.tertiary_alumni_invitations.findFirst({
          where: { ...scopeWhere(ctx), intent_id: dto.intent_id },
          select: INVITATION_SELECT,
        }),
      expected: {
        award_id: dto.award_id,
        purpose: dto.purpose,
        recipient_kind: dto.recipient_kind,
        recipient_ref: dto.recipient_ref,
        channel: dto.channel,
      },
      create: () => this.queue(ctx, dto),
    });
    return invitationView(row, replayed);
  }

  private async queue(ctx: TertiaryCtx, dto: TertiaryInviteAlumniDto) {
    const policies = await requireTransitionPolicies(
      { prisma: this.prisma, audit: this.audit },
      ctx,
      'alumni.invite',
    );
    const policy = policies.alumni_invitation.body;
    if (!isAlumniInvitationPolicyBody(policy))
      throw policyUnusable('alumni_invitation');
    const outside = (
      [
        ['purpose', policy.purposes, dto.purpose],
        ['channel', policy.channels, dto.channel],
        ['recipient', policy.recipients, dto.recipient_kind],
      ] as const
    ).find(([, allowed, value]) => !allowed.includes(value));
    if (outside) {
      await auditTertiaryRefusal(
        this.audit,
        ctx,
        'tertiary_alumni_invitation',
        `${outside[0]}_not_permitted`,
      );
      throw new DomainException(
        ErrorCode.TERTIARY_NOT_AUTHORISED,
        `The invitation ${outside[0]} is not permitted by the alumni policy`,
        { policy: 'alumni_invitation', field: outside[0] },
      );
    }
    return this.prisma.$transaction(async (tx) => {
      const award = await tx.tertiary_awards.findFirst({
        where: { id: dto.award_id, ...scopeWhere(ctx) },
        select: { id: true },
      });
      if (!award) throw tertiaryNotFound('Award');
      const created = await tx.tertiary_alumni_invitations.create({
        data: {
          ...scopeWhere(ctx),
          award_id: award.id,
          purpose: dto.purpose,
          recipient_kind: dto.recipient_kind,
          recipient_ref: dto.recipient_ref,
          channel: dto.channel,
          policy_version_id: policies.alumni_invitation.id,
          state: 'QUEUED',
          expires_at: addDays(
            tertiaryClock.now(),
            policy.invitation_validity_days,
          ),
          created_by: ctx.actorId,
          state_changed_at: tertiaryClock.now(),
          intent_id: dto.intent_id,
        },
        select: INVITATION_SELECT,
      });
      await auditTertiary(
        this.audit,
        ctx,
        tx,
        'tertiary_alumni_invitation',
        created.id,
      );
      return created;
    });
  }
}
