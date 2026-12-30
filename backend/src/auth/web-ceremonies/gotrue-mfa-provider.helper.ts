import { randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import {
  BffProviderExchange,
  boundedJson,
} from '../bff-provider-exchange.helper';
import type { SupabaseStrategy } from '../supabase.strategy';
import { DisabledWebCeremonyProvider } from './ceremony-provider.port';
import type { CeremonyContext } from './ceremony-context.helper';
import {
  ceremonyUnavailable,
  mfaVerificationFailed,
} from './ceremony-errors.helper';
import { BffMfaCustody } from './bff-mfa-custody.helper';
import { providerPrincipalRequest } from '../provider-principal-request.helper';

export type MfaTokenValidator = Pick<
  SupabaseStrategy,
  'validateProviderAccessToken'
>;
const text = (v: unknown, max = 16384): v is string =>
  typeof v === 'string' && v.length > 0 && Buffer.byteLength(v, 'utf8') <= max;
const factor = (v: string) => /^[A-Za-z0-9-]{1,64}$/.test(v);
/**
 * GoTrue's enrolment reply embeds the QR code as an SVG data URI (about 520 KB
 * measured on supabase/gotrue v2.197). Only that call may read up to 1 MiB;
 * every other provider reply keeps the 256 KB default.
 */
const ENROL_MAX_BODY = 1024 * 1024;

/** GoTrue Auth API only. No SDK persistence, factor secrets, retries or provider error disclosure. */
export class GoTrueMfaProvider extends DisabledWebCeremonyProvider {
  private readonly exchange: BffProviderExchange;
  constructor(
    private readonly origin: string,
    private readonly apiKey: string,
    private readonly custody: BffMfaCustody,
    private readonly validator: MfaTokenValidator,
    private readonly transport: typeof fetch = fetch,
  ) {
    super();
    // Reuse the BFF's strict HTTPS origin/key/timeout configuration validation.
    this.exchange = new BffProviderExchange(origin, apiKey, 10000, transport);
  }

  private async request(
    userId: string,
    path: string,
    token: string,
    body?: Record<string, string>,
    method = 'POST',
    maxBytes?: number,
  ) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await this.transport(
        `${this.origin}/auth/v1${path}`,
        providerPrincipalRequest(
          { userId },
          {
            method,
            redirect: 'error',
            credentials: 'omit',
            cache: 'no-store',
            signal: controller.signal,
            headers: {
              apikey: this.apiKey,
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
              Accept: 'application/json',
            },
            ...(body ? { body: JSON.stringify(body) } : {}),
          },
        ),
      );
      if (!response.ok) {
        await response.body?.cancel().catch(() => undefined);
        throw ceremonyUnavailable();
      }
      if (response.status === 204) return {};
      const data = await boundedJson(response, maxBytes);
      if (controller.signal.aborted) throw ceremonyUnavailable();
      return data;
    } catch {
      throw ceremonyUnavailable();
    } finally {
      controller.abort();
      clearTimeout(timer);
    }
  }

  private async current(userId: string, ctx?: CeremonyContext) {
    if (!ctx || ctx.userId !== userId) throw mfaVerificationFailed();
    const before = await this.custody.capture(ctx);
    const principal = await this.validator.validateProviderAccessToken(
      before.credentials.accessToken,
    );
    if (
      principal.userId !== userId ||
      !principal.sessionId ||
      principal.tenant_id !== ctx.tenantId
    )
      throw mfaVerificationFailed();
    return { before, principal, ctx };
  }

  override async enrollTotp(userId?: string, ctx?: CeremonyContext) {
    if (!userId) throw mfaVerificationFailed();
    const { before } = await this.current(userId, ctx);
    // A unique name per attempt: GoTrue refuses a second factor with the same
    // friendly name, so an abandoned unverified factor must never block a retry.
    const data = await this.request(
      userId,
      '/factors',
      before.credentials.accessToken,
      { factor_type: 'totp', friendly_name: `brightpath-${randomUUID()}` },
      'POST',
      ENROL_MAX_BODY,
    );
    const totp = data.totp;
    const id = text(data.id, 64) && factor(data.id) ? data.id : null;
    if (
      !id ||
      !totp ||
      typeof totp !== 'object' ||
      !('uri' in totp) ||
      !text(totp.uri, 4096) ||
      !totp.uri.startsWith('otpauth://totp/')
    ) {
      // Best effort: do not leave an unusable unverified factor behind.
      if (id)
        await this.request(
          userId,
          `/factors/${id}`,
          before.credentials.accessToken,
          undefined,
          'DELETE',
        ).catch(() => undefined);
      throw ceremonyUnavailable();
    }
    return { factorId: id, otpauthUri: totp.uri };
  }

  private async passwordMatches(
    ctx: CeremonyContext,
    token: string,
    password: string,
  ): Promise<boolean> {
    try {
      const user = await this.request(
        ctx.userId,
        '/user',
        token,
        undefined,
        'GET',
      );
      if (user.id !== ctx.userId || !text(user.email, 320)) return false;
      const login = await this.exchange.password(user.email, password, {
        userId: ctx.userId,
      });
      try {
        const checked = await this.validator.validateProviderAccessToken(
          login.accessToken,
        );
        return checked.userId === ctx.userId;
      } finally {
        // Releasing the throwaway proof session is hygiene, not part of the proof
        // (INV-AUTHZ-044). GoTrue answers 403 session_not_found when the session
        // is already gone, e.g. after the concurrent TOTP verify; a failed release
        // must not turn a valid password proof into a refusal.
        await this.request(
          ctx.userId,
          '/logout?scope=local',
          login.accessToken,
        ).catch(() => undefined);
      }
    } catch {
      return false;
    }
  }

  private async verifyCode(
    userId: string,
    token: string,
    factorId: string,
    code: string,
  ) {
    const challenge = await this.request(
      userId,
      `/factors/${factorId}/challenge`,
      token,
      {},
    );
    if (!text(challenge.id, 128)) throw ceremonyUnavailable();
    return this.request(userId, `/factors/${factorId}/verify`, token, {
      challenge_id: challenge.id,
      code,
    });
  }

  /** A purpose step-up grants assurance only after both current-password and TOTP proofs pass. */
  async assure(
    ctx: CeremonyContext,
    factorId: string,
    code: string,
    password?: string,
    consumeProof?: (tx: Prisma.TransactionClient) => Promise<boolean>,
  ): Promise<boolean> {
    try {
      if (!factor(factorId) || !/^[0-9]{6}$/.test(code)) return false;
      const { before, principal } = await this.current(ctx.userId, ctx);
      const token = before.credentials.accessToken;
      // Evaluate both proofs, including a rejected password, without exposing which failed.
      const [passwordResult, totpResult] = await Promise.allSettled([
        password === undefined
          ? Promise.resolve(true)
          : this.passwordMatches(ctx, token, password),
        this.verifyCode(ctx.userId, token, factorId, code),
      ]);
      if (
        passwordResult.status !== 'fulfilled' ||
        !passwordResult.value ||
        totpResult.status !== 'fulfilled'
      )
        return false;
      const data = totpResult.value;
      if (
        !text(data.access_token) ||
        !text(data.refresh_token) ||
        data.token_type !== 'bearer'
      )
        return false;
      const verified = await this.validator.validateProviderAccessToken(
        data.access_token,
      );
      // The signature has been verified above. Inspect aal only on that verified token.
      const claims: unknown = JSON.parse(
        Buffer.from(data.access_token.split('.')[1], 'base64url').toString(
          'utf8',
        ),
      );
      if (
        !claims ||
        typeof claims !== 'object' ||
        !('aal' in claims) ||
        claims.aal !== 'aal2' ||
        verified.userId !== ctx.userId ||
        verified.sessionId !== principal.sessionId ||
        verified.tenant_id !== ctx.tenantId
      )
        return false;
      if (!principal.sessionId) return false;
      await this.custody.grant(
        ctx,
        before,
        principal.sessionId,
        factorId,
        { accessToken: data.access_token, refreshToken: data.refresh_token },
        code,
        consumeProof,
      );
      return true;
    } catch {
      // Includes provider outage, invalid/ambiguous assurance and storage failure: never elevate.
      return false;
    }
  }
}
