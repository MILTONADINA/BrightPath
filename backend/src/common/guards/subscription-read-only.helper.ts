import { ExecutionContext, HttpException, HttpStatus } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { PrismaService } from '../../prisma/prisma.service';
import { READ_ONLY_SCHOOL_EXPORT_KEY } from '../decorators/read-only-school-export.decorator';
import { ErrorCode } from '../errors/error-codes';

export const READ_ONLY_SCHOOL_MESSAGE =
  'Your school is read-only because it has no paid plan. You can still read and export.';

const READ_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/** A trial recorded for the school whose window holds now. Always read live. */
export async function hasRunningTrial(
  prisma: PrismaService,
  tenantId: string,
): Promise<boolean> {
  const now = new Date();
  const trial = await prisma.tenant_trials.findFirst({
    where: {
      tenant_id: tenantId,
      state: 'active',
      starts_at: { lte: now },
      ends_at: { gt: now },
    },
    select: { id: true },
  });
  return trial !== null;
}

/**
 * Feature 36 J135 (PROVISIONAL ruling 3): after the trial, without a paid plan,
 * reads and exports answer and every other write is refused with the reason.
 */
export function assertReadOnlyRequest(
  reflector: Reflector,
  context: ExecutionContext,
): true {
  const { method } = context.switchToHttp().getRequest<{ method?: string }>();
  if (method && READ_METHODS.has(method)) return true;
  if (
    reflector.getAllAndOverride<boolean>(READ_ONLY_SCHOOL_EXPORT_KEY, [
      context.getHandler(),
      context.getClass(),
    ])
  ) {
    return true;
  }
  throw new HttpException(
    {
      statusCode: HttpStatus.PAYMENT_REQUIRED,
      error: 'Payment Required',
      code: ErrorCode.SUBSCRIPTION_INACTIVE,
      message: READ_ONLY_SCHOOL_MESSAGE,
    },
    HttpStatus.PAYMENT_REQUIRED,
  );
}
