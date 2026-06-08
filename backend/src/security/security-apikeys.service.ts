import { Injectable, NotFoundException } from '@nestjs/common';
import { createHash, randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';

/** Default API-key shape returned to the portal. */
export interface ApiKeyView {
  id: string;
  tenant_id: string;
  name: string;
  key_prefix: string;
  permissions: string[];
  rate_limit: number;
  expires_at?: string | null;
  last_used_at?: string | null;
  is_active: boolean;
  created_at: string;
}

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
  async listKeys(userId: string): Promise<ApiKeyView[]> {
    const tenantId = await this.tenantOf(userId);
    if (!tenantId) return [];
    const rows = await this.prisma.api_keys.findMany({
      where: { tenant_id: tenantId },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
    return rows.map((r) => this.mapKey(r));
  }

  /** Create a new API key, returning the one-time plaintext secret. */
  async createKey(
    userId: string,
    input: {
      name: string;
      permissions: string[];
      rate_limit?: number;
      expires_at?: string;
    },
  ): Promise<{ key: ApiKeyView; secret: string }> {
    const tenantId = await this.tenantOf(userId);
    if (!tenantId) throw new NotFoundException('Tenant context required');

    const secret = `bp_${randomBytes(24).toString('hex')}`;
    const key_hash = createHash('sha256').update(secret).digest('hex');
    const key_prefix = secret.slice(0, 11);

    const row = await this.prisma.api_keys.create({
      data: {
        tenant_id: tenantId,
        name: input.name,
        key_hash,
        key_prefix,
        scopes: input.permissions,
        rate_limit_per_hour: input.rate_limit ?? 1000,
        expires_at: input.expires_at ? new Date(input.expires_at) : null,
        is_active: true,
        created_by: userId,
      },
    });
    return { key: this.mapKey(row), secret };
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

  private mapKey(r: {
    id: string;
    tenant_id: string;
    name: string;
    key_prefix: string;
    scopes: string[];
    rate_limit_per_hour: number | null;
    expires_at: Date | null;
    last_used_at: Date | null;
    is_active: boolean | null;
    created_at: Date | null;
  }): ApiKeyView {
    return {
      id: r.id,
      tenant_id: r.tenant_id,
      name: r.name,
      key_prefix: r.key_prefix,
      permissions: r.scopes ?? [],
      rate_limit: r.rate_limit_per_hour ?? 1000,
      expires_at: r.expires_at ? r.expires_at.toISOString() : null,
      last_used_at: r.last_used_at ? r.last_used_at.toISOString() : null,
      is_active: r.is_active ?? false,
      created_at: r.created_at ? r.created_at.toISOString() : '',
    };
  }
}
