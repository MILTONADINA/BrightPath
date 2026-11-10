import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { EncryptionService } from '../common/encryption.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  buildStartRecord,
  ceremonyHash,
  generateCeremonySecrets,
  verifyCallback,
} from './provider-custody-oauth-policy.helper';
import {
  OAUTH_CONNECT_OPERATION,
  PROVIDER_OAUTH_ADAPTERS,
  ProviderOAuthAdapter,
  ProviderOAuthAdapterRegistry,
  connectOperationRequest,
  consumeStart,
  notAdmitted,
  findStart,
  refuseOAuth,
  storeProviderTokens,
  clearProviderTokens,
} from './provider-custody.helper';
import { ProviderDecisionsService } from './provider-decisions.service';

export { OAUTH_CONNECT_OPERATION };

export interface OAuthPrincipal {
  tenantId: string;
  principalId: string;
}

/**
 * Backend-owned delegated OAuth ceremony (FR-001..FR-003, US-73.1,
 * INV-SEC-023). The browser receives only the provider authorization
 * redirect; state, nonce, PKCE verifier and tokens never leave the server.
 * Reachable only when ProviderCustodyAdmissionGuard admits
 * `integrations.delegated_oauth` (off in every profile today, FR-006).
 */
@Injectable()
export class ProviderCustodyOAuthService {
  private readonly logger = new Logger(ProviderCustodyOAuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly encryption: EncryptionService,
    private readonly config: ConfigService,
    private readonly decisions: ProviderDecisionsService,
    @Inject(PROVIDER_OAUTH_ADAPTERS)
    private readonly adapters: ProviderOAuthAdapterRegistry,
  ) {}

  private adapter(provider: string): ProviderOAuthAdapter {
    return this.adapters.get(provider) ?? notAdmitted();
  }

  /** The one exact callback URI; absent configuration => not admitted. */
  private redirectUri(): string {
    const uri = this.config.get<string>('INTEGRATIONS_OAUTH_REDIRECT_URI');
    return uri?.startsWith('https://') ? uri : notAdmitted();
  }

  private async tenantCountry(tenantId: string): Promise<string> {
    const tenant = await this.prisma.tenants.findUnique({
      where: { id: tenantId },
      select: { country_code: true },
    });
    return tenant?.country_code ?? '';
  }

  /** FR-001: create the single-use start record; return only the redirect. */
  async start(
    who: OAuthPrincipal,
    provider: string,
    accountRef: string,
    browserBinding: string,
    now = new Date(),
  ): Promise<{ redirect_url: string; expires_at: string }> {
    const adapter = this.adapter(provider);
    const redirect_uri = this.redirectUri();
    const decisionId = await this.decisions.assertAdmitted(
      who.tenantId,
      connectOperationRequest(adapter, await this.tenantCountry(who.tenantId), accountRef),
    );
    const secrets = generateCeremonySecrets();
    const record = buildStartRecord(
      {
        tenant_id: who.tenantId,
        organization_id: null,
        principal_id: who.principalId,
        provider,
        purpose: OAUTH_CONNECT_OPERATION,
        redirect_uri,
        browser_binding: browserBinding,
      },
      secrets,
      now,
    );
    await this.prisma.integration_oauth_starts.create({
      data: {
        ...record,
        account_ref: accountRef,
        decision_id: decisionId,
        pkce_ref: this.encryption.encrypt(secrets.pkce_verifier),
        nonce_ref: this.encryption.encrypt(secrets.nonce),
      },
    });
    this.logger.log(`integration.oauth.started provider=${provider}`);
    return {
      redirect_url: adapter.authorizationUrl({
        state: secrets.state,
        nonce: secrets.nonce,
        pkce_challenge: secrets.pkce_challenge,
        pkce_method: secrets.pkce_method,
        redirect_uri,
        scopes: adapter.scopes,
      }),
      expires_at: record.expires_at.toISOString(),
    };
  }

  /**
   * FR-002: verify state/principal/tenant/browser/redirect BEFORE any
   * provider call, consume atomically (one winner), re-derive authority,
   * exchange the code and store tokens encrypted (FR-003).
   */
  async callback(
    who: OAuthPrincipal,
    state: string,
    code: string,
    browserBinding: string,
    now = new Date(),
  ): Promise<{ provider: string; oauth_status: string }> {
    const redirect_uri = this.redirectUri();
    const start = await findStart(this.prisma, who.tenantId, ceremonyHash(state));
    const refusal = verifyCallback(
      start,
      {
        tenant_id: who.tenantId,
        principal_id: who.principalId,
        redirect_uri,
        browser_binding: browserBinding,
      },
      now,
    );
    if (refusal || !start) refuseOAuth(refusal ?? 'missing');
    if (!(await consumeStart(this.prisma, who.tenantId, start.id, now))) {
      refuseOAuth('consumed');
    }
    const adapter = this.adapter(start.provider);
    // Authority is re-derived now, never trusted from the state payload.
    await this.decisions.assertAdmitted(
      who.tenantId,
      connectOperationRequest(adapter, await this.tenantCountry(who.tenantId), start.account_ref),
    );
    const tokens = await adapter
      .exchangeCode({
        code,
        pkce_verifier: this.encryption.decrypt(start.pkce_ref),
        nonce: start.nonce_ref ? this.encryption.decrypt(start.nonce_ref) : '',
        redirect_uri,
      })
      .catch(() => {
        throw new DomainException(
          ErrorCode.PROVIDER_UPSTREAM_UNAVAILABLE,
          'Could not reach the provider; try again',
        );
      });
    // A different provider account than the start record named: store nothing.
    if (tokens.account_ref !== start.account_ref) refuseOAuth('account');
    return storeProviderTokens(this.prisma, this.encryption, {
      tenantId: who.tenantId,
      adapter,
      tokens,
      decisionId: start.decision_id,
      now,
    });
  }

  /** Recovery: delete tokens and invalidate the provider's decisions. */
  async disconnect(who: OAuthPrincipal, provider: string, now = new Date()) {
    const cleared = await clearProviderTokens(this.prisma, who.tenantId, provider, now);
    const invalidated = await this.decisions.invalidateAllForProvider(
      who.tenantId,
      provider,
      'disconnected',
      now,
    );
    this.logger.log(`integration.disabled provider=${provider}`);
    return { disconnected: cleared > 0, decisions_invalidated: invalidated };
  }
}
