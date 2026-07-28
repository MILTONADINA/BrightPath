import { PrismaService } from '../prisma/prisma.service';

export interface CommChannelSpec {
  channel?: string;
  bodyChannelField?: string;
  communicationIdParam?: string;
}

export interface CommChannelRequest {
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
    const communication = await prisma.communications.findFirst({
      where: { id, tenant_id: tenantId },
      select: { type: true },
    });
    return communication?.type ? normalizeChannel(communication.type) : null;
  }
  return normalizeChannel(spec.channel ?? 'email');
}
