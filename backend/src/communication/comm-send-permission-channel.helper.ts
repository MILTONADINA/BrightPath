import { PrismaService } from '../prisma/prisma.service';
import { normalizeRole } from '../auth/app-roles';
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

/**
 * Canonical identity for every communication policy channel.
 *
 * Legacy rows predate write-time normalization, so readers must apply this
 * exact rule after a tenant-scoped read. Prisma's case-insensitive equality
 * does not trim stored whitespace and would otherwise treat ` sms ` as
 * unconfigured, activating the permission matrix's legacy fail-open branch.
 */
export const canonicalCommunicationChannel = (value: string): string =>
  value.trim().toLowerCase().slice(0, 30);

/** Canonical role identity used by communication policy writes and readers. */
export const canonicalCommunicationRole = (value: string): string =>
  normalizeRole(value) ?? value.trim().toLowerCase();

/** Keep every legacy row equivalent to the requested canonical channel. */
export function communicationMatrixRowsForChannel<
  T extends { channel: string },
>(rows: readonly T[], requestedChannel: string): T[] {
  const channel = canonicalCommunicationChannel(requestedChannel);
  if (!channel) return [];
  return rows.filter(
    (row) => canonicalCommunicationChannel(row.channel) === channel,
  );
}

/** Match every legacy raw row for one canonical role/channel identity. */
export function communicationMatrixRowsForIdentity<
  T extends { role: string; channel: string },
>(rows: readonly T[], requestedRole: string, requestedChannel: string): T[] {
  const role = canonicalCommunicationRole(requestedRole);
  return communicationMatrixRowsForChannel(rows, requestedChannel).filter(
    (row) => canonicalCommunicationRole(row.role) === role,
  );
}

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
    if (typeof raw === 'string' && raw.trim()) {
      return canonicalCommunicationChannel(raw);
    }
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
    return communication?.type
      ? canonicalCommunicationChannel(communication.type)
      : null;
  }
  return canonicalCommunicationChannel(spec.channel ?? 'email');
}
