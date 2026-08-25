import {
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  API_KEY_ENFORCEMENT,
  type ApiKeyPage,
  apiKeyView,
} from './security-apikey-view.helper';
export { API_KEY_ENFORCEMENT } from './security-apikey-view.helper';

/**
 * SecurityApiKeysService — tenant API-key management plus tenant security
 * settings and the current auth-session lookup. tenant_id is always resolved
 * from the authenticated caller (profiles), never from the client.
 */
@Injectable()
export class SecurityApiKeysService {
  constructor(private prisma: PrismaService) {}

  private async tenantOf(userId: string): Promise<string | null> {
    if (!userId) return null;
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return profile?.tenant_id ?? null;
  }

  /** List the tenant's API keys (never exposes the hash). */
  async listKeys(
    userId: string,
    cursor?: string,
    limit = 50,
  ): Promise<ApiKeyPage> {
    const tenantId = await this.tenantOf(userId);
    if (!tenantId) {
      return {
        items: [],
        total: 0,
        pageInfo: { hasMore: false, nextCursor: null },
        enforcement: API_KEY_ENFORCEMENT,
      };
    }
    const where = {
      tenant_id: tenantId,
      ...(cursor ? { id: { lt: cursor } } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.api_keys.findMany({
        where,
        orderBy: { id: 'desc' },
        take: limit + 1,
      }),
      this.prisma.api_keys.count({ where: { tenant_id: tenantId } }),
    ]);
    const hasMore = rows.length > limit;
    const visible = hasMore ? rows.slice(0, limit) : rows;
    return {
      items: visible.map(apiKeyView),
      total,
      pageInfo: {
        hasMore,
        nextCursor: hasMore ? (visible.at(-1)?.id ?? null) : null,
      },
      enforcement: API_KEY_ENFORCEMENT,
    };
  }

  /** Refuse issuance until a request path actually authenticates these keys. */
  async createKey(
    userId: string,
    _input: {
      name: string;
      permissions: string[];
      rate_limit?: number;
      expires_at?: string;
    },
  ): Promise<never> {
    const tenantId = await this.tenantOf(userId);
    if (!tenantId) throw new NotFoundException('Tenant context required');

    throw new ServiceUnavailableException({
      code: 'API_KEY_AUTHENTICATION_UNAVAILABLE',
      message:
        'API-key issuance is unavailable until request authentication and policy enforcement are implemented.',
      enforcement: API_KEY_ENFORCEMENT,
    });
  }

  /** Soft-revoke a key (only within the caller's tenant). */
  async revokeKey(userId: string, id: string): Promise<{ success: boolean }> {
    const tenantId = await this.tenantOf(userId);
    if (!tenantId) throw new NotFoundException('Tenant context required');
    const existing = await this.prisma.api_keys.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!existing) throw new NotFoundException('API key not found');
    await this.prisma.api_keys.update({
      where: { id },
      data: { is_active: false },
    });
    return { success: true };
  }
}
