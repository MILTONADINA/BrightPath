import { Injectable, NotFoundException } from '@nestjs/common';
import { createHash, randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';

/** Lifecycle state as the API reports it (revocation wins over expiry). */
export type ApiKeyStatus = 'active' | 'expired' | 'revoked';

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
  /** Computed: 'expired' once expires_at has passed — is_active alone lied. */
  status: ApiKeyStatus;
  created_at: string;
}

/**
 * What the backend ACTUALLY enforces for tenant API keys — same
 * "state enforcement explicitly instead of letting the UI infer it" precedent
 * as security-enforcement.ts (SecurityEnforcementView).
 *
 * NO request path authenticates with an API key today: nothing reads
 * api_keys.key_hash outside this service, there is no x-api-key/ApiKey auth
 * strategy, and every route is guarded by SupabaseGuard (JWT). The issued
 * secrets therefore grant NOTHING, and scopes/rate-limit/expiry are metadata
 * until a consumer exists. A real implementation needs: (1) an ApiKeyGuard/
 * Passport strategy hashing the presented secret to api_keys.key_hash and
 * checking is_active + expires_at, (2) scope→route mapping, (3) a rate-limit
 * store keyed by key id, (4) last_used_at updates — plus explicit routes that
 * opt in to key auth.
 */
export const API_KEY_ENFORCEMENT = {
  authenticates_requests: false,
  scopes_enforced: false,
  rate_limit_enforced: false,
  expiry_enforced: false,
  notes: [
    'API keys are issued and stored (hashed) but no endpoint accepts them for ' +
      'authentication yet; all requests authenticate with a user JWT.',
    'Scopes, rate limits and expiry are recorded and reported (see `status`) ' +
      'but cannot take effect until key authentication exists.',
  ],
} as const;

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
  ): Promise<{
    key: ApiKeyView;
    secret: string;
    enforcement: typeof API_KEY_ENFORCEMENT;
  }> {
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
    // The enforcement view rides along so the admin creating a key is told at
    // that exact moment what the key does (and does not) control.
    return { key: this.mapKey(row), secret, enforcement: API_KEY_ENFORCEMENT };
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
    const isActive = r.is_active ?? false;
    // expires_at is @db.Timestamptz (an instant) — a plain now-comparison is
    // correct. A key past its expiry must stop presenting as 'active': that
    // was the one advertised control cheap enough to make truthful here.
    const expired =
      r.expires_at !== null && r.expires_at.getTime() <= Date.now();
    return {
      id: r.id,
      tenant_id: r.tenant_id,
      name: r.name,
      key_prefix: r.key_prefix,
      permissions: r.scopes ?? [],
      rate_limit: r.rate_limit_per_hour ?? 1000,
      expires_at: r.expires_at ? r.expires_at.toISOString() : null,
      last_used_at: r.last_used_at ? r.last_used_at.toISOString() : null,
      is_active: isActive,
      status: !isActive ? 'revoked' : expired ? 'expired' : 'active',
      created_at: r.created_at ? r.created_at.toISOString() : '',
    };
  }
}
