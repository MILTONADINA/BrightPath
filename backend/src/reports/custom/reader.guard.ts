import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import type { ReplayView } from '../../common/interceptors/idempotency.interceptor';
import { queueActor, refuse } from '../../grades/request-queue/actor';
import { PrismaService } from '../../prisma/prisma.service';
import { readableFields, requireFields } from './access';

/** Open only to a person whose live grants read some catalogue field. */
@Injectable()
export class CustomReportReaderGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const readable = await readableFields(this.prisma, queueActor(request));
    if (!readable.length) throw refuse('You may not build reports here.');
    return true;
  }
}

/** A stored save answer is read out only under the same live grants. */
export const customReportSaveReplay: ReplayView = async (
  prisma,
  _tenantId,
  cached,
  request: Request,
) => {
  const actor = queueActor(request);
  const body = cached as { data?: { id?: string }; id?: string } | null;
  const id = body?.id ?? body?.data?.id;
  const row =
    id &&
    (await prisma.custom_report_definitions.findFirst({
      where: {
        id,
        tenant_id: actor.tenantId,
        organization_id: actor.organizationId,
        author_id: actor.actorId,
      },
      select: { dataset: true, fields: true },
    }));
  if (!row) throw refuse('This answer is not available here.');
  await requireFields(prisma, actor, row.dataset, row.fields);
  return cached;
};
