import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  Injectable,
} from '@nestjs/common';
import type { Request } from 'express';
import type { ReplayView } from '../../common/interceptors/idempotency.interceptor';
import { PrismaService } from '../../prisma/prisma.service';
import { queueActor, refuse } from './actor';
import { requireMover } from './authorize';

/** A move carries an Idempotency-Key, and the replay asks the live grant again. */
@Injectable()
export class TranscriptMoveGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const key = request.headers['idempotency-key'];
    if (typeof key !== 'string' || !/^[A-Za-z0-9._:-]{8,128}$/.test(key))
      throw Object.assign(
        new BadRequestException('An Idempotency-Key header is required.'),
        { provenNoEffect: true },
      );
    await requireMover(this.prisma, queueActor(request));
    return true;
  }
}

/** A stored answer is read out only to a live holder, in the request's school. */
export const transcriptMoveReplay: ReplayView = async (
  prisma,
  _tenantId,
  cached,
  request: Request,
) => {
  const actor = queueActor(request);
  await requireMover(prisma, actor);
  const body = cached as { data?: { id?: string }; id?: string } | null;
  const id = body?.id ?? body?.data?.id;
  const row =
    id &&
    (await prisma.transcript_requests.findFirst({
      where: {
        id,
        tenant_id: actor.tenantId,
        organization_id: actor.organizationId,
      },
      select: { id: true },
    }));
  if (!row) throw refuse('This answer is not available here.');
  return cached;
};
