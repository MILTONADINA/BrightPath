import {
  BadRequestException,
  ConflictException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { boundedJson, boundedString } from './bff-provider-exchange.helper';

const MAX_TOKEN = 16 * 1024;
const unavailable = () =>
  new ServiceUnavailableException('Identity provider is unavailable');
const denied = () => new UnauthorizedException('Authentication failed');
const codeRejected = () =>
  new UnauthorizedException('Verification code was not accepted');
const factorRefused = () =>
  new BadRequestException('Factor could not be changed');

export interface MfaFactorSummary {
  id: string;
  type: string;
  status: string;
}

export interface EnrolledTotp {
  factorId: string;
  qrCode: string;
  secret: string;
  uri: string;
}

type Method = 'GET' | 'POST' | 'DELETE';
type Reader<T> = (response: Response) => Promise<T>;

const discard = async (response: Response): Promise<void> => {
  await response.body?.cancel().catch(() => undefined);
};

const text = (value: unknown): string | null =>
  boundedString(value, 4096) ? value : null;

/**
 * Provider-owned TOTP calls (FR-004). BrightPath holds no TOTP seed or verifier:
 * enrolment, challenge, verification and removal are delegated to the provider
 * factor API with the BFF session's own bearer. Each call is one attempt and
 * no provider body, factor secret or code is echoed in an error.
 */
export class BffMfaExchange {
  readonly #origin: string;
  readonly #apiKey: string;
  readonly #timeoutMs: number;
  readonly #fetch: typeof fetch;

  constructor(
    origin: string,
    apiKey: string,
    timeoutMs: number,
    transport: typeof fetch = fetch,
  ) {
    let url: URL;
    try {
      url = new URL(origin);
    } catch {
      throw new Error('Invalid BFF provider configuration');
    }
    if (
      origin.length > 2048 ||
      url.protocol !== 'https:' ||
      url.origin !== origin ||
      url.username ||
      url.password ||
      !boundedString(apiKey, MAX_TOKEN) ||
      /[^\x21-\x7e]/.test(apiKey) ||
      !Number.isSafeInteger(timeoutMs) ||
      timeoutMs < 1 ||
      timeoutMs > 30000
    )
      throw new Error('Invalid BFF provider configuration');
    this.#origin = origin;
    this.#apiKey = apiKey;
    this.#timeoutMs = timeoutMs;
    this.#fetch = transport;
  }

  /** Factors on the user, read from the provider user record. */
  listFactors(accessToken: string): Promise<MfaFactorSummary[]> {
    return this.call('GET', '/auth/v1/user', accessToken, null, async (res) => {
      if (res.status === 401 || res.status === 403) {
        await discard(res);
        throw denied();
      }
      if (res.status !== 200) {
        await discard(res);
        throw unavailable();
      }
      const data = await boundedJson(res).catch(() => {
        throw unavailable();
      });
      const factors = Array.isArray(data.factors) ? data.factors : [];
      return factors.flatMap((entry): MfaFactorSummary[] => {
        const f = entry as Record<string, unknown>;
        return typeof f.id === 'string' &&
          typeof f.factor_type === 'string' &&
          typeof f.status === 'string'
          ? [{ id: f.id, type: f.factor_type, status: f.status }]
          : [];
      });
    });
  }

  /** Creates an unverified TOTP factor; the material is returned once. */
  enrollTotp(accessToken: string): Promise<EnrolledTotp> {
    return this.call(
      'POST',
      '/auth/v1/factors',
      accessToken,
      { factor_type: 'totp' },
      async (res) => {
        if (res.status === 422 || res.status === 409) {
          await discard(res);
          throw new ConflictException({
            code: 'MFA_ENROLMENT_CONFLICT',
            message: 'Authenticator setup is already in progress.',
          });
        }
        if (res.status !== 200 && res.status !== 201) {
          await discard(res);
          throw res.status === 401 || res.status === 403
            ? denied()
            : unavailable();
        }
        const data = await boundedJson(res).catch(() => {
          throw unavailable();
        });
        const totp = (data.totp ?? {}) as Record<string, unknown>;
        const qr = text(totp.qr_code);
        const secret = text(totp.secret);
        const uri = text(totp.uri);
        if (typeof data.id !== 'string' || !qr || !secret || !uri)
          throw unavailable();
        return { factorId: data.id, qrCode: qr, secret, uri };
      },
    );
  }

  /** Opens one provider challenge for a factor; returns its challenge id. */
  challengeFactor(accessToken: string, factorId: string): Promise<string> {
    return this.call(
      'POST',
      `/auth/v1/factors/${encodeURIComponent(factorId)}/challenge`,
      accessToken,
      {},
      async (res) => {
        if (res.status !== 200 && res.status !== 201) {
          await discard(res);
          throw unavailable();
        }
        const data = await boundedJson(res).catch(() => {
          throw unavailable();
        });
        if (typeof data.id !== 'string' || !boundedString(data.id, 256))
          throw unavailable();
        return data.id;
      },
    );
  }

  /** Verifies a TOTP code; success returns provider tokens for the session. */
  verifyFactor(
    accessToken: string,
    factorId: string,
    challengeId: string,
    code: string,
  ): Promise<{ accessToken: string; refreshToken: string }> {
    return this.call(
      'POST',
      `/auth/v1/factors/${encodeURIComponent(factorId)}/verify`,
      accessToken,
      { challenge_id: challengeId, code },
      async (res) => {
        if (res.status === 400 || res.status === 401 || res.status === 422) {
          await discard(res);
          throw codeRejected();
        }
        if (res.status !== 200) {
          await discard(res);
          throw unavailable();
        }
        const data = await boundedJson(res).catch(() => {
          throw unavailable();
        });
        if (
          data.token_type !== 'bearer' ||
          !boundedString(data.access_token, MAX_TOKEN) ||
          !boundedString(data.refresh_token, MAX_TOKEN)
        )
          throw unavailable();
        return {
          accessToken: data.access_token,
          refreshToken: data.refresh_token,
        };
      },
    );
  }

  /** Removes one of the caller's own factors (provider enforces ownership). */
  deleteFactor(accessToken: string, factorId: string): Promise<void> {
    return this.call(
      'DELETE',
      `/auth/v1/factors/${encodeURIComponent(factorId)}`,
      accessToken,
      null,
      async (res) => {
        await discard(res);
        if (res.status === 200 || res.status === 204) return;
        if (res.status === 401 || res.status === 403) throw denied();
        if (res.status === 400 || res.status === 404 || res.status === 422)
          throw factorRefused();
        throw unavailable();
      },
    );
  }

  /** Ends one provider session (local) or every session of the user (global). */
  signOut(accessToken: string, scope: 'local' | 'global'): Promise<void> {
    return this.call(
      'POST',
      `/auth/v1/logout?scope=${scope}`,
      accessToken,
      null,
      async (res) => {
        await discard(res);
        if (res.status !== 204 && res.status !== 200) throw unavailable();
      },
    );
  }

  private async call<T>(
    method: Method,
    path: string,
    bearer: string,
    body: Record<string, unknown> | null,
    read: Reader<T>,
  ): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.#timeoutMs);
    try {
      const headers: Record<string, string> = {
        apikey: this.#apiKey,
        Accept: 'application/json',
        Authorization: `Bearer ${bearer}`,
      };
      if (body !== null) headers['Content-Type'] = 'application/json';
      const response = await this.#fetch(`${this.#origin}${path}`, {
        method,
        redirect: 'error',
        credentials: 'omit',
        cache: 'no-store',
        signal: controller.signal,
        headers,
        body: body === null ? undefined : JSON.stringify(body),
      });
      return await read(response);
    } catch (error) {
      if (
        error instanceof ServiceUnavailableException ||
        error instanceof UnauthorizedException ||
        error instanceof BadRequestException ||
        error instanceof ConflictException
      )
        throw error;
      throw unavailable();
    } finally {
      controller.abort(); // Also cancels any unconsumed body.
      clearTimeout(timer);
    }
  }
}
