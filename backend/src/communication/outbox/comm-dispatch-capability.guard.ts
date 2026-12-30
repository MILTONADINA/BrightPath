import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
} from '@nestjs/common';
import { isUUID } from 'class-validator';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { PrismaService } from '../../prisma/prisma.service';
import {
  COMM_CAPABILITY_GRANTS,
  requireCommCapability,
  type CommCapabilityGrantSource,
} from './comm-capability-grants';
import {
  refuseDispatch,
  resolveDispatchContext,
} from './comm-dispatch-context.helper';

/** FR-023/FR-024: runs before response-cache replay; current authority is never cached. */
@Injectable()
export class CommDispatchCapabilityGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(COMM_CAPABILITY_GRANTS)
    private readonly grants: CommCapabilityGrantSource,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const actorId = req.user?.sub;
    const tenantId = req.user?.tenant_id;
    if (
      !actorId ||
      !tenantId ||
      req.user.actorSub ||
      req.user.impersonationSessionId
    )
      refuseDispatch();
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body))
      refuseDispatch();
    const body = req.body as Record<string, unknown>;
    if (typeof body.audience_ref !== 'string' || !isUUID(body.audience_ref))
      refuseDispatch();
    if (typeof body.message_ref !== 'string' || !isUUID(body.message_ref))
      refuseDispatch();
    const audience = await this.prisma.comm_dispatch_audiences.findFirst({
      where: {
        id: body.audience_ref,
        tenant_id: tenantId,
        sender_principal_id: actorId,
      },
    });
    if (!audience) refuseDispatch();
    try {
      await requireCommCapability(this.grants, {
        actorId,
        tenantId,
        organizationId: audience.organization_id,
        capability: 'communication.dispatch',
        resourceRef: audience.id,
        purpose: audience.purpose,
        channel: 'sms',
      });
    } catch {
      refuseDispatch();
    }
    await resolveDispatchContext(this.prisma, tenantId, actorId, {
      message_ref: body.message_ref,
      audience_ref: body.audience_ref,
      channels: ['sms'],
      intent_id: typeof body.intent_id === 'string' ? body.intent_id : '',
    });
    return true;
  }
}
