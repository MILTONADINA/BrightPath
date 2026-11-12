import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { TertiaryInvitationActionDto } from './dto/tertiary-graduation.dto';
import {
  auditTertiary,
  stateConflict,
  tertiaryClock,
} from './tertiary-db.helper';
import {
  INVITATION_SELECT,
  invitationView,
} from './tertiary-invitation.service';
import {
  resolveTertiaryCtx,
  scopeWhere,
  tertiaryNotFound,
  type TertiaryActor,
} from './tertiary-scope.helper';

/**
 * Closing an invitation (FR-013): withdraw (only while QUEUED) or decline.
 * Neither creates a directory, mentorship or fundraising grant, publishes a
 * profile or changes an academic record.
 */
@Injectable()
export class TertiaryInvitationCloseService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async close(
    actor: TertiaryActor,
    id: string,
    dto: TertiaryInvitationActionDto,
    target: 'WITHDRAWN' | 'DECLINED',
  ) {
    const ctx = await resolveTertiaryCtx(
      this.prisma,
      actor,
      dto.organization_id,
    );
    return this.prisma.$transaction(async (tx) => {
      const row = await tx.tertiary_alumni_invitations.findFirst({
        where: { id, ...scopeWhere(ctx) },
        select: INVITATION_SELECT,
      });
      if (!row) throw tertiaryNotFound('Invitation');
      if (row.state === target) return invitationView(row, true);
      const open =
        target === 'WITHDRAWN' ? ['QUEUED'] : ['QUEUED', 'DISPATCHED'];
      if (!open.includes(row.state))
        throw stateConflict('This invitation can no longer change');
      const moved = await tx.tertiary_alumni_invitations.updateMany({
        where: { id, ...scopeWhere(ctx), state: row.state },
        data: { state: target, state_changed_at: tertiaryClock.now() },
      });
      if (moved.count !== 1)
        throw stateConflict('The invitation changed; reload and retry');
      await auditTertiary(
        this.audit,
        ctx,
        tx,
        `tertiary_alumni_invitation_${target.toLowerCase()}`,
        id,
      );
      return invitationView({ ...row, state: target }, false);
    });
  }
}
