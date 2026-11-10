import {
  BadRequestException,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { BffProviderCredentials } from './bff-session-crypto.helper';
import { boundedJson, boundedString } from './bff-provider-exchange.helper';

const MAX_TOKEN = 16 * 1024;
const unavailable = () =>
  new ServiceUnavailableException('Identity provider is unavailable');
/** Generic refusal: never says whether an account, link or password was the cause. */
const refused = () =>
  new BadRequestException('Recovery could not be completed');

type Reader<T> = (response: Response) => Promise<T>;

/** Drains and discards a body so the connection is released. */
const discard = async (response: Response): Promise<void> => {
  await response.body?.cancel().catch(() => undefined);
};

/**
 * Provider calls for the recovery ceremony (BP-IDENTITY-RECOVERY-001). Each
 * call is a single attempt: no SDK session state, no redirects, no retry of
 * single-use recovery material. Provider bodies and tokens are never echoed.
 */
export class BffRecoveryExchange {
  private readonly logger = new Logger('BffRecoveryExchange');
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

  /**
   * Asks the provider to send recovery material. Every outcome resolves the same
   * way, so the caller answers identically for known and unknown addresses and
   * for a mailer outage. Provider failures are logged for operators without the
   * address (BP-IDENTITY-RECOVERY-001: no account signal on the response).
   */
  async requestRecovery(email: string): Promise<void> {
    if (!boundedString(email, 320)) return;
    await this.call(
      'POST',
      '/auth/v1/recover',
      null,
      { email },
      async (response) => {
        await discard(response);
        if (response.status >= 500)
          this.logger.error(
            `Recovery mail provider failed with HTTP ${response.status}`,
          );
      },
    ).catch(() => {
      this.logger.error('Recovery mail provider was unreachable');
    });
  }

  /** Exchanges one emailed token hash for a provider session (single use). */
  verifyRecovery(tokenHash: string): Promise<BffProviderCredentials> {
    if (!boundedString(tokenHash, 512)) return Promise.reject(refused());
    return this.call(
      'POST',
      '/auth/v1/verify',
      null,
      { type: 'recovery', token_hash: tokenHash },
      async (response) => {
        if (response.status !== 200) {
          await discard(response);
          throw response.status >= 500 ? unavailable() : refused();
        }
        const data = await boundedJson(response).catch(() => {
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

  /** Sets the password on the user identified by the recovery session. */
  updatePassword(accessToken: string, password: string): Promise<void> {
    if (!boundedString(accessToken, MAX_TOKEN))
      return Promise.reject(refused());
    return this.call(
      'PUT',
      '/auth/v1/user',
      accessToken,
      { password },
      async (response) => {
        await discard(response);
        if (response.status === 200) return;
        throw response.status >= 500 ? unavailable() : refused();
      },
    );
  }

  /** Ends every provider session of the user (scope=global). */
  signOutGlobal(accessToken: string): Promise<void> {
    if (!boundedString(accessToken, MAX_TOKEN))
      return Promise.reject(unavailable());
    return this.call(
      'POST',
      '/auth/v1/logout?scope=global',
      accessToken,
      null,
      async (response) => {
        await discard(response);
        if (response.status !== 204 && response.status !== 200)
          throw unavailable();
      },
    );
  }

  /** One attempt; the timeout covers the body read as well as the request. */
  private async call<T>(
    method: 'POST' | 'PUT',
    path: string,
    bearer: string | null,
    body: Record<string, unknown> | null,
    read: Reader<T>,
  ): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.#timeoutMs);
    try {
      const headers: Record<string, string> = {
        apikey: this.#apiKey,
        Accept: 'application/json',
      };
      if (body !== null) headers['Content-Type'] = 'application/json';
      if (bearer !== null) headers.Authorization = `Bearer ${bearer}`;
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
      if (error instanceof ServiceUnavailableException) throw error;
      if (error instanceof BadRequestException) throw error;
      throw unavailable();
    } finally {
      controller.abort(); // Also cancels any unconsumed body.
      clearTimeout(timer);
    }
  }
}
