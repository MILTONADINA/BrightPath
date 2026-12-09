import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { getRoleLevel } from './app-roles';
import { resolveImpersonationAuthority } from './impersonation-authority.helper';
import {
  computeSupportElevationExpiry,
  emitSupportElevationStartedAlert,
} from './security-principal-threat.helper';
import type { StartImpersonationDto } from './dto/auth.dto';
import type { BrowserSupportElevationResponseDto } from './dto/browser-support-elevation-response.dto';

export interface BrowserElevationRow {
  id: string;
  admin_id: string;
  target_user_id: string;
  tenant_id: string;
  reason: string;
  started_at: Date;
  expires_at: Date;
  ended_at: Date | null;
}

export function browserElevationDisplay(
  row?: BrowserElevationRow,
): BrowserSupportElevationResponseDto {
  return row
    ? {
        elevated: true,
        reason: row.reason,
        session: {
          id: row.id,
          admin_id: row.admin_id,
          target_user_id: row.target_user_id,
          target_tenant_id: row.tenant_id,
          started_at: row.started_at,
          expires_at: row.expires_at,
        },
      }
    : { elevated: false, reason: null, session: null };
}

/** Dormant support variant; never registered by release 1. No browser credential exists. */
@Injectable()
export class BrowserSupportElevationService {
  private readonly logger = new Logger(BrowserSupportElevationService.name);
  constructor(private readonly prisma: PrismaService) {}

  async start(
    sessionId: string,
    generation: number,
    actorId: string,
    data: StartImpersonationDto,
  ) {
    const result = await this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<Array<{ ok: boolean }>>`
        SELECT public.bff_lock_support_session(${sessionId}::uuid,${actorId}::uuid,${generation}::integer) AS ok`;
      if (locked[0]?.ok !== true)
        throw new UnauthorizedException('Support session unavailable');
      // Recheck the same target-school and lifecycle authority as the native path.
      // Browser support is platform-only: tenant admins/owners cannot activate it.
      const authority = await resolveImpersonationAuthority(
        tx,
        actorId,
        data.targetUserId,
        undefined,
        true,
      );
      if (
        Math.min(
          ...authority.targetRoles.map((r) => getRoleLevel(r.role)),
          Infinity,
        ) <=
        Math.min(
          ...authority.impersonatorRoles.map((r) => getRoleLevel(r.role)),
          Infinity,
        )
      )
        throw new ForbiddenException(
          'Cannot impersonate equal or higher authority',
        );
      if (!data.reason.trim())
        throw new BadRequestException('A support reason is required');
      await tx.$executeRaw`SELECT public.bff_close_support_elevations(${sessionId}::uuid,${actorId}::uuid,false)`;
      const previous = await tx.$queryRaw<BrowserElevationRow[]>`
        SELECT * FROM impersonation_logs WHERE web_only AND web_session_id=${sessionId}::uuid
          AND admin_id=${actorId}::uuid AND web_intent_id=${data.intent_id}::uuid`;
      if (previous[0]) {
        if (
          previous[0].target_user_id !== data.targetUserId ||
          previous[0].reason !== data.reason ||
          previous[0].ended_at
        )
          throw new BadRequestException('Support intent has already been used');
        return { row: previous[0], created: false };
      }
      const live = await tx.$queryRaw<BrowserElevationRow[]>`
        SELECT * FROM public.bff_read_support_elevation(${sessionId}::uuid,${actorId}::uuid)`;
      if (live.length)
        throw new BadRequestException('End current support elevation first');
      const started = new Date();
      const expiry = computeSupportElevationExpiry(started);
      const rows = await tx.$queryRaw<BrowserElevationRow[]>`
        INSERT INTO impersonation_logs(admin_id,target_user_id,tenant_id,reason,started_at,expires_at,created_at,
          web_only,web_session_id,web_intent_id)
        VALUES(${actorId}::uuid,${data.targetUserId}::uuid,${authority.tenantId}::uuid,${data.reason},${started},${expiry},NOW(),
          true,${sessionId}::uuid,${data.intent_id}::uuid) RETURNING *`;
      if (!rows[0])
        throw new UnauthorizedException('Support session unavailable');
      return { row: rows[0], created: true };
    });
    if (result.created)
      void emitSupportElevationStartedAlert(
        this.logger,
        result.row.id,
        result.row.expires_at,
      );
    return browserElevationDisplay(result.row);
  }

  async status(sessionId: string, actorId: string) {
    const rows = await this.prisma.$queryRaw<BrowserElevationRow[]>`
      SELECT * FROM public.bff_read_support_elevation(${sessionId}::uuid,${actorId}::uuid)`;
    return browserElevationDisplay(rows[0]);
  }

  async stop(
    sessionId: string,
    generation: number,
    actorId: string,
    elevationId: string,
  ) {
    await this.prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<Array<{ ok: boolean }>>`
        SELECT public.bff_lock_support_session(${sessionId}::uuid,${actorId}::uuid,${generation}::integer) AS ok`;
      if (rows[0]?.ok !== true)
        throw new UnauthorizedException('Support session unavailable');
      const target = await tx.$queryRaw<BrowserElevationRow[]>`
        SELECT * FROM impersonation_logs WHERE id=${elevationId}::uuid AND web_only
          AND web_session_id=${sessionId}::uuid AND admin_id=${actorId}::uuid`;
      if (!target[0])
        throw new ForbiddenException('Support session unavailable');
      // An old stop retry cannot close a later elevation of the same browser.
      if (target[0].ended_at) return;
      // Binding comes from the authenticated principal. Works after elevation expiry.
      await tx.$executeRaw`SELECT public.bff_close_support_elevations(${sessionId}::uuid,${actorId}::uuid,true)`;
    });
    return { success: true };
  }
}
