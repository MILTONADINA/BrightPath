import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { communicationActorWhere } from './communication-actor-scope.helper';

export interface CommChannelSpec {
  channel?: string;
  bodyChannelField?: string;
  communicationIdParam?: string;
}

export interface CommChannelRequest {
  user?: { sub?: string; userId?: string };
  organizationScope?: ActorOrganizationScope;
  body?: Record<string, unknown>;
  params?: Record<string, unknown>;
}

const normalizeChannel = (value: string) =>
  value.trim().toLowerCase().slice(0, 30);

/**
 * Resolve the exact channel the dispatch path will use. Draft sends carry only
 * an :id, so their channel must come from a tenant-scoped communications row;
 * otherwise an SMS draft could be checked against the default email policy.
 */
export async function resolveCommPermissionChannel(
  prisma: PrismaService,
  spec: CommChannelSpec,
  request: CommChannelRequest,
  tenantId: string,
): Promise<string | null> {
  if (spec.bodyChannelField) {
    const raw = request.body?.[spec.bodyChannelField];
    if (typeof raw === 'string' && raw.trim()) return normalizeChannel(raw);
  }
  if (spec.communicationIdParam) {
    const id = request.params?.[spec.communicationIdParam];
    if (typeof id !== 'string' || !id) return null;
    const userId = request.user?.sub ?? request.user?.userId;
    if (!userId || !request.organizationScope) return null;
    const communication = await prisma.communications.findFirst({
      // INV-AUTHZ-025: this policy read happens before the owning service. It
      // must use the service's exact visibility predicate so a hidden row cannot
      // select a channel-specific denial or consume a daily-limit reservation.
      where: {
        id,
        tenant_id: tenantId,
        NOT: { status: 'deleted' },
        ...communicationActorWhere({
          userId,
          organizationScope: request.organizationScope,
        }),
      },
      select: { type: true },
    });
    return communication?.type ? normalizeChannel(communication.type) : null;
  }
  return normalizeChannel(spec.channel ?? 'email');
}
