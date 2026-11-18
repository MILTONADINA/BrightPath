import { Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EncryptionService } from '../common/encryption.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  OAuthRefusalReason,
  OAuthStartRecordFacts,
} from './provider-custody-oauth-policy.helper';

/**
 * Persistence and adapter contracts for backend-owned delegated OAuth
 * (FR-001..FR-003). Real provider calls are out of scope: providers plug in
 * only through `ProviderOAuthAdapter`, and the default registry is EMPTY
 * (no live keys, no SDK), so every start is refused until a reviewed adapter
 * and a current provider decision exist.
 */

export const PROVIDER_OAUTH_ADAPTERS = Symbol('PROVIDER_OAUTH_ADAPTERS');

export interface ProviderTokenSet {
  access_token: string;
  refresh_token: string | null;
  expires_at: Date | null;
  /** The provider account the tokens belong to. */
  account_ref: string;
  scopes: string[];
}

export interface ProviderOAuthAdapter {
  provider: string;
  /** integration_settings.integration_type for this provider. */
  integration_type: string;
  environment: 'sandbox' | 'live';
  product_version: string;
  scopes: string[];
  authorizationUrl(p: {
    state: string;
    nonce: string;
    pkce_challenge: string;
    pkce_method: 'S256';
    redirect_uri: string;
    scopes: string[];
  }): string;
  exchangeCode(p: {
    code: string;
    pkce_verifier: string;
    nonce: string;
    redirect_uri: string;
  }): Promise<ProviderTokenSet>;
}

export type ProviderOAuthAdapterRegistry = ReadonlyMap<
  string,
  ProviderOAuthAdapter
>;

/** No adapter ships: provider calls stay behind reviewed sandbox adapters. */
export const EMPTY_PROVIDER_OAUTH_ADAPTERS: ProviderOAuthAdapterRegistry =
  new Map();

/** The catalogue operation every delegated connection must be admitted for. */
export const OAUTH_CONNECT_OPERATION = 'integration.oauth.connect';

/**
 * Fixed portal route the callback returns to; status is read from the API.
 * The portal BrowserRouter has no basename, so the route carries no /portal prefix.
 */
export const OAUTH_RETURN_ROUTE = '/settings/integrations';
/** HttpOnly browser-binding cookie (never readable by script). */
export const OAUTH_BROWSER_COOKIE = 'bp_oauth_bind';

const logger = new Logger('ProviderCustodyOAuth');

/** The one disabled-provider refusal (403 PROVIDER.OPERATION.NOT_ADMITTED). */
export function notAdmitted(): never {
  throw new DomainException(
    ErrorCode.PROVIDER_OPERATION_NOT_ADMITTED,
    'This provider operation is not admitted',
  );
}

/** The exact connect operation a provider decision must admit (FR-001). */
export function connectOperationRequest(
  adapter: ProviderOAuthAdapter,
  country: string,
  accountRef: string,
) {
  return {
    catalogue_operation_id: OAUTH_CONNECT_OPERATION,
    provider: adapter.provider,
    product_version: adapter.product_version,
    country,
    currency: null,
    account_ref: accountRef,
    signing_key_ref: null,
    environment: adapter.environment,
  };
}

/** Identity-opaque refusal; the reason is logged as a class only. */
export function refuseOAuth(reason: OAuthRefusalReason | 'account'): never {
  logger.warn(`integration.oauth.refused reason=${reason}`);
  throw new DomainException(
    ErrorCode.INTEGRATION_OAUTH_STATE_INVALID,
    'This connection link is no longer valid. Start the connection again.',
  );
}

export interface StoredStart extends OAuthStartRecordFacts {
  id: string;
  pkce_ref: string;
  nonce_ref: string | null;
  account_ref: string;
  decision_id: string | null;
}

/** Tenant-predicated lookup by state hash (unique). */
export async function findStart(
  prisma: PrismaService,
  tenantId: string,
  stateHash: string,
): Promise<StoredStart | null> {
  return prisma.integration_oauth_starts.findFirst({
    where: { tenant_id: tenantId, state_hash: stateHash },
  });
}

/** Single conditional update: exactly one concurrent callback wins. */
export async function consumeStart(
  prisma: PrismaService,
  tenantId: string,
  id: string,
  now: Date,
): Promise<boolean> {
  const claim = await prisma.integration_oauth_starts.updateMany({
    where: {
      id,
      tenant_id: tenantId,
      consumed_at: null,
      expires_at: { gt: now },
    },
    data: { consumed_at: now },
  });
  return claim.count === 1;
}

/**
 * FR-003: store tokens encrypted, server-side only, with a conditional
 * token_version bump (concurrent edit => "changed elsewhere"). Nothing
 * secret is returned.
 */
export async function storeProviderTokens(
  prisma: PrismaService,
  encryption: EncryptionService,
  input: {
    tenantId: string;
    adapter: ProviderOAuthAdapter;
    tokens: ProviderTokenSet;
    decisionId: string | null;
    now: Date;
  },
): Promise<{ provider: string; oauth_status: string }> {
  const { tenantId, adapter, tokens, now } = input;
  const ciphertext = encryption.encrypt(
    JSON.stringify({
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token,
      expires_at: tokens.expires_at?.toISOString() ?? null,
    }),
  );
  const data = {
    oauth_token_encrypted: ciphertext,
    oauth_status: 'CONNECTED',
    oauth_account_ref: tokens.account_ref,
    oauth_scopes: tokens.scopes,
    decision_id: input.decisionId,
    updated_at: now,
  };
  const existing = await prisma.integration_settings.findFirst({
    where: { tenant_id: tenantId, provider: adapter.provider },
    select: { id: true, token_version: true },
  });
  if (!existing) {
    await prisma.integration_settings.create({
      data: {
        tenant_id: tenantId,
        integration_type: adapter.integration_type,
        provider: adapter.provider,
        is_active: false,
        token_version: 1,
        ...data,
      },
    });
  } else {
    const updated = await prisma.integration_settings.updateMany({
      where: {
        id: existing.id,
        tenant_id: tenantId,
        token_version: existing.token_version,
      },
      data: { ...data, token_version: existing.token_version + 1 },
    });
    if (updated.count !== 1) {
      throw new DomainException(
        ErrorCode.RESOURCE_ALREADY_EXISTS,
        'This integration changed elsewhere; reload and retry',
      );
    }
  }
  logger.log(`integration.oauth.completed provider=${adapter.provider}`);
  return { provider: adapter.provider, oauth_status: 'CONNECTED' };
}

/** Recovery: delete token material and deactivate on disconnect. */
export async function clearProviderTokens(
  prisma: PrismaService,
  tenantId: string,
  provider: string,
  now: Date,
): Promise<number> {
  const result = await prisma.integration_settings.updateMany({
    where: { tenant_id: tenantId, provider },
    data: {
      oauth_token_encrypted: null,
      oauth_status: 'DISCONNECTED',
      is_active: false,
      updated_at: now,
    },
  });
  return result.count;
}

/** Tenant country for the decision request (tenant from the JWT only). */
export async function tenantCountry(
  prisma: PrismaService,
  tenantId: string,
): Promise<string> {
  const tenant = await prisma.tenants.findUnique({
    where: { id: tenantId },
    select: { country_code: true },
  });
  return tenant?.country_code ?? '';
}

/** Provider code exchange; any failure is a typed, retry-with-fresh-start error. */
export async function exchangeOrUnavailable(
  adapter: ProviderOAuthAdapter,
  params: Parameters<ProviderOAuthAdapter['exchangeCode']>[0],
): Promise<ProviderTokenSet> {
  try {
    return await adapter.exchangeCode(params);
  } catch {
    throw new DomainException(
      ErrorCode.PROVIDER_UPSTREAM_UNAVAILABLE,
      'Could not reach the provider; try again',
    );
  }
}
