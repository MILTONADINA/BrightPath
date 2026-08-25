/** Lifecycle state as the API reports it (revocation wins over expiry). */
export type ApiKeyStatus = 'active' | 'expired' | 'revoked';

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
  status: ApiKeyStatus;
  created_at: string;
}

/** Honest disclosure until a request-authentication consumer exists. */
export const API_KEY_ENFORCEMENT = {
  authenticates_requests: false,
  scopes_enforced: false,
  rate_limit_enforced: false,
  expiry_enforced: false,
  notes: [
    'API keys are stored as administrative records but no endpoint accepts ' +
      'them for authentication; all requests authenticate with a user JWT.',
    'Issuance is unavailable until authentication, scope, rate-limit, expiry, ' +
      'revocation, and last-used enforcement are implemented together.',
  ],
} as const;

export interface ApiKeyPage {
  items: ApiKeyView[];
  total: number;
  pageInfo: { hasMore: boolean; nextCursor: string | null };
  enforcement: typeof API_KEY_ENFORCEMENT;
}

export function apiKeyView(row: {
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
  const isActive = row.is_active ?? false;
  const expired =
    row.expires_at !== null && row.expires_at.getTime() <= Date.now();
  return {
    id: row.id,
    tenant_id: row.tenant_id,
    name: row.name,
    key_prefix: row.key_prefix,
    permissions: row.scopes ?? [],
    rate_limit: row.rate_limit_per_hour ?? 1000,
    expires_at: row.expires_at?.toISOString() ?? null,
    last_used_at: row.last_used_at?.toISOString() ?? null,
    is_active: isActive,
    status: !isActive ? 'revoked' : expired ? 'expired' : 'active',
    created_at: row.created_at?.toISOString() ?? '',
  };
}
