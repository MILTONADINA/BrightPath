import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

type TerminateOtherSessionsArgs =
  | { userId: string; currentSessionId: string }
  | { userId: string; currentSessionId: string; tenantId: string };

/** Shared mutation with an explicit distinction between global self-service and tenant administration. */
export function terminateOtherSessions(
  prisma: PrismaService,
  args: TerminateOtherSessionsArgs,
) {
  const tenantScoped = 'tenantId' in args;
  if (tenantScoped && !args.tenantId) {
    throw new ForbiddenException('Tenant context required');
  }
  return prisma.user_sessions.updateMany({
    where: {
      user_id: args.userId,
      ...(tenantScoped ? { tenant_id: args.tenantId } : {}),
      id: { not: args.currentSessionId },
      is_active: true,
    },
    data: { is_active: false, ended_at: new Date() },
  });
}
