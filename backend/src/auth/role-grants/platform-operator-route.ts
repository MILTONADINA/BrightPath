import { type ExecutionContext, ForbiddenException } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import {
  PLATFORM_OPERATOR_DOOR_KEY,
  PlatformOperatorGrantGuard,
} from '../../platform/platform-operator-grant.guard';
import type { PrismaService } from '../../prisma/prisma.service';

/**
 * PS-AC1..PS-AC3: the platform operator door of a RolesGuard route. The grant
 * guard is the one reader of the grant; `false` leaves the role refusal
 * standing, so a route without the door is refused exactly as before.
 */
export async function admitPlatformOperator(
  deps: { reflector: Reflector; prisma: PrismaService },
  context: ExecutionContext,
): Promise<boolean> {
  const declared = deps.reflector.getAllAndOverride<boolean>(
    PLATFORM_OPERATOR_DOOR_KEY,
    [context.getHandler(), context.getClass()],
  );
  if (!declared) return false;
  try {
    return await new PlatformOperatorGrantGuard(deps.prisma).canActivate(
      context,
    );
  } catch (error) {
    if (error instanceof ForbiddenException) return false;
    throw error;
  }
}
