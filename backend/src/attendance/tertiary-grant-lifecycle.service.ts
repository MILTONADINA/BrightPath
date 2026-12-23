import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AttendanceNamedApprovers } from '../tertiary-attendance/tertiary-attendance-policy.helper';
import type {
  TertiaryGrantCapabilityDto,
  TertiaryRevokeCapabilityDto,
} from './dto/tertiary-capability-grant.dto';
import type { TertiaryAttendanceDecisionPageQueryDto } from './dto/tertiary-attendance-decisions.dto';
import {
  auditTertiary,
  replayOrConflict,
  tertiaryCursorArgs,
  tertiaryNotFound,
  tertiaryPage,
  tertiaryRequestDigest,
  tertiaryStateConflict,
  withTertiarySchema,
  type TertiaryActor,
} from './tertiary-attendance-decisions.helper';
import {
  databaseNow,
  lifecycleTransaction,
  lockSchool,
  requireAnotherPerson,
  requireNamedApprover,
} from './tertiary-lifecycle.helper';
import {
  GRANT_VIEW,
  grantView,
  revokeGrant,
} from './tertiary-grant-revoke.helper';

const FAMILY = 'tertiary_attendance_capability_grant';

/** SL-GRANT: append-only grants given by a person the school named. */
@Injectable()
export class TertiaryGrantLifecycleService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly approvers: AttendanceNamedApprovers,
  ) {}

  grant(actor: TertiaryActor, dto: TertiaryGrantCapabilityDto) {
    return withTertiarySchema(async () => {
      requireAnotherPerson(actor.userId, dto.user_id, FAMILY);
      await requireNamedApprover(this.approvers, actor, FAMILY);
      const scope = {
        tenant_id: actor.tenantId,
        organization_id: actor.organizationId,
      };
      const digest = tertiaryRequestDigest(dto);
      return lifecycleTransaction(this.prisma, async (tx) => {
        await requireNamedApprover(this.approvers, actor, FAMILY, tx);
        await lockSchool(tx, actor);
        const grants = tx.tertiary_attendance_capability_grants;
        const stored = await grants.findFirst({
          where: { ...scope, intent_id: dto.intent_id },
          select: { ...GRANT_VIEW, request_digest: true },
        });
        const replay = replayOrConflict(
          stored && {
            ...stored,
            request_digest: stored.request_digest ?? '',
          },
          digest,
        );
        if (replay) return grantView(replay);
        const member = await tx.$queryRaw<unknown[]>(Prisma.sql`
          SELECT 1 AS present FROM public.user_roles
          WHERE tenant_id = ${actor.tenantId}::uuid
            AND organization_id = ${actor.organizationId}::uuid
            AND user_id = ${dto.user_id}::uuid
          LIMIT 1`);
        if (member.length === 0) throw tertiaryNotFound();
        const now = await databaseNow(tx);
        const expiresAt = new Date(dto.expires_at);
        if (expiresAt <= now)
          throw tertiaryStateConflict('The grant window has already ended');
        const current = await grants.count({
          where: {
            ...scope,
            user_id: dto.user_id,
            capability: dto.capability,
            revoked_at: null,
            expires_at: { gt: now },
          },
        });
        if (current > 0)
          throw tertiaryStateConflict(
            'A current grant exists; revoke it before granting a new window',
          );
        const row = await grants.create({
          data: {
            ...scope,
            user_id: dto.user_id,
            capability: dto.capability,
            granted_by: actor.userId,
            granted_at: now,
            expires_at: expiresAt,
            reason: dto.reason,
            intent_id: dto.intent_id,
            request_digest: digest,
          },
          select: GRANT_VIEW,
        });
        await auditTertiary(
          tx,
          actor,
          'tertiary.capability.grant',
          'tertiary_attendance_capability_grant',
          row.id,
          {
            user_id: dto.user_id,
            capability: dto.capability,
            expires_at: dto.expires_at,
          },
        );
        return grantView(row);
      });
    });
  }

  revoke(
    actor: TertiaryActor,
    grantId: string,
    dto: TertiaryRevokeCapabilityDto,
  ) {
    return withTertiarySchema(async () => {
      await requireNamedApprover(this.approvers, actor, FAMILY);
      return revokeGrant(this.prisma, actor, grantId, dto, (tx) =>
        requireNamedApprover(this.approvers, actor, FAMILY, tx),
      );
    });
  }

  list(actor: TertiaryActor, query: TertiaryAttendanceDecisionPageQueryDto) {
    return withTertiarySchema(async () => {
      await requireNamedApprover(this.approvers, actor, FAMILY);
      const limit = query.limit ?? 25;
      const grants = this.prisma.tertiary_attendance_capability_grants;
      const window = tertiaryCursorArgs(limit, query.cursor);
      const rows = await grants.findMany({
        where: {
          tenant_id: actor.tenantId,
          organization_id: actor.organizationId,
        },
        select: GRANT_VIEW,
        ...window,
        take: window.take,
      });
      const page = tertiaryPage(rows.map(grantView), limit);
      return { ...page, pagination: 'LIVE_KEYSET' };
    });
  }
}
