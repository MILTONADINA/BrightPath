import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { recordNativeSessionEnds } from '../auth/native-custody-session-end.helper';

type TerminateOtherSessionsArgs =
  | { userId: string; currentSessionId: string }
  | { userId: string; currentSessionId: string; tenantId: string };

/**
 * Shared mutation with an explicit distinction between global self-service and
 * tenant administration. ADR-012 F18: each native-bound session it ends writes
 * one custody row (SESSION_OWNER for self-service, TENANT_ADMINISTRATOR for the
 * tenant-scoped administrative variant) in the same transaction.
 */
export function terminateOtherSessions(
  prisma: PrismaService,
  args: TerminateOtherSessionsArgs,
) {
  const tenantScoped = 'tenantId' in args;
  if (tenantScoped && !args.tenantId) {
    throw new ForbiddenException('Tenant context required');
  }
  const endedAt = new Date();
  return prisma.$transaction(async (tx) => {
    const ended = await tx.user_sessions.updateMany({
      where: {
        user_id: args.userId,
        ...(tenantScoped ? { tenant_id: args.tenantId } : {}),
        id: { not: args.currentSessionId },
        is_active: true,
      },
      data: { is_active: false, ended_at: endedAt },
    });
    await recordNativeSessionEnds(tx, {
      userId: args.userId,
      ...(tenantScoped ? { tenantId: args.tenantId } : {}),
      endedAt,
      actor: tenantScoped ? 'TENANT_ADMINISTRATOR' : 'SESSION_OWNER',
    });
    return ended;
  });
}

/** Self-service: keep the caller's session by its Supabase session_id claim. */
export function terminateOtherSessionsByToken(
  prisma: PrismaService,
  userId: string,
  currentSessionToken: string,
) {
  const endedAt = new Date();
  return prisma.$transaction(async (tx) => {
    const ended = await tx.user_sessions.updateMany({
      where: {
        user_id: userId,
        session_token: { not: currentSessionToken },
        is_active: true,
      },
      data: { is_active: false, ended_at: endedAt },
    });
    await recordNativeSessionEnds(tx, {
      userId,
      endedAt,
      actor: 'SESSION_OWNER',
    });
    return ended;
  });
}
