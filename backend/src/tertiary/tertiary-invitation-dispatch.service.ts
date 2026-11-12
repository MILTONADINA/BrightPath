import { Inject, Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { TertiaryInvitationActionDto } from './dto/tertiary-graduation.dto';
import {
  auditTertiary,
  auditTertiaryRefusal,
  stateConflict,
  tertiaryClock,
} from './tertiary-db.helper';
import { invitationDispatchAllowed } from './tertiary-graduation-rules.helper';
import {
  INVITATION_SELECT,
  invitationView,
} from './tertiary-invitation.service';
import {
  TERTIARY_INVITATION_DISPATCHER,
  type TertiaryInvitationDispatcher,
} from './tertiary-ports';
import {
  resolveTertiaryCtx,
  scopeWhere,
  tertiaryNotFound,
  type TertiaryActor,
} from './tertiary-scope.helper';

/**
 * Invitation dispatch (FR-013, SC-007): the state is re-decided at the moment
 * of dispatch, the QUEUED -> DISPATCHED claim is a single conditional update,
 * and the provider is called only by the request that won it - so any number
 * of replays yields one effect, and a withdrawal that landed first always
 * denies. A provider failure releases the claim so the invitation stays queued.
 */
@Injectable()
export class TertiaryInvitationDispatchService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(TERTIARY_INVITATION_DISPATCHER)
    private readonly dispatcher: TertiaryInvitationDispatcher,
  ) {}

  async dispatch(
    actor: TertiaryActor,
    id: string,
    dto: TertiaryInvitationActionDto,
  ) {
    const ctx = await resolveTertiaryCtx(
      this.prisma,
      actor,
      dto.organization_id,
    );
    const find = () =>
      this.prisma.tertiary_alumni_invitations.findFirst({
        where: { id, ...scopeWhere(ctx) },
        select: INVITATION_SELECT,
      });
    const row = await find();
    if (!row) throw tertiaryNotFound('Invitation');
    const now = tertiaryClock.now();
    const verdict = invitationDispatchAllowed(row, now);
    if (!verdict.ok) return this.refuse(ctx, id, row, verdict.code);

    const claimed = await this.prisma.tertiary_alumni_invitations.updateMany({
      where: { id, ...scopeWhere(ctx), state: 'QUEUED' },
      data: { state: 'DISPATCHED', state_changed_at: now },
    });
    if (claimed.count !== 1) {
      const current = await find();
      if (!current) throw tertiaryNotFound('Invitation');
      return this.refuse(
        ctx,
        id,
        current,
        current.state === 'WITHDRAWN'
          ? 'withdrawn'
          : current.state === 'DISPATCHED'
            ? 'already_dispatched'
            : 'closed',
      );
    }
    try {
      await this.dispatcher.send({
        invitation_id: id,
        channel: row.channel,
        purpose: row.purpose,
        recipient_kind: row.recipient_kind,
        recipient_ref: row.recipient_ref,
      });
    } catch (error) {
      await this.prisma.tertiary_alumni_invitations.updateMany({
        where: { id, ...scopeWhere(ctx), state: 'DISPATCHED' },
        data: { state: 'QUEUED', state_changed_at: tertiaryClock.now() },
      });
      throw error;
    }
    await this.prisma.$transaction((tx) =>
      auditTertiary(
        this.audit,
        ctx,
        tx,
        'tertiary_alumni_invitation_dispatched',
        id,
      ),
    );
    return invitationView({ ...row, state: 'DISPATCHED' }, false);
  }

  private async refuse(
    ctx: Parameters<typeof auditTertiaryRefusal>[1],
    id: string,
    row: Parameters<typeof invitationView>[0],
    code: 'withdrawn' | 'expired' | 'already_dispatched' | 'closed',
  ) {
    if (code === 'already_dispatched') return invitationView(row, true);
    await auditTertiaryRefusal(
      this.audit,
      ctx,
      'tertiary_alumni_invitation_dispatch',
      code,
    );
    if (code === 'withdrawn') {
      throw new DomainException(
        ErrorCode.TERTIARY_INVITATION_WITHDRAWN,
        'This invitation was withdrawn and will not be sent',
      );
    }
    if (code === 'expired') {
      await this.prisma.tertiary_alumni_invitations.updateMany({
        where: { id, ...scopeWhere(ctx), state: 'QUEUED' },
        data: { state: 'EXPIRED', state_changed_at: tertiaryClock.now() },
      });
    }
    throw stateConflict('This invitation can no longer be sent');
  }
}
