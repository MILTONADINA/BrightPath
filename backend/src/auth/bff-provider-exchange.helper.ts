import {
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { preprincipalUnavailable } from '../common/guards/preprincipal-unavailable.helper';
import type { BffProviderCredentials } from './bff-session-crypto.helper';
import {
  providerPrincipalRequest,
  providerUserPrincipal,
  type ProviderLimiterPrincipal,
} from './provider-principal-request.helper';

const MAX_BODY = 256 * 1024;
const MAX_TOKEN = 16 * 1024;
const unavailable = () =>
  new ServiceUnavailableException('Identity provider is unavailable');
const denied = () => new UnauthorizedException('Authentication failed');

function boundedString(value: unknown, max: number): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    Buffer.byteLength(value, 'utf8') <= max &&
    Buffer.from(value, 'utf8').toString('utf8') === value
  );
}

export async function boundedJson(
  response: Response,
  maxBytes: number = MAX_BODY,
): Promise<Record<string, unknown>> {
  const length = response.headers.get('content-length');
  if (length !== null && (!/^\d+$/.test(length) || Number(length) > maxBytes))
    throw unavailable();
  if (!response.body) throw unavailable();
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      bytes += chunk.value.byteLength;
      if (bytes > maxBytes) throw unavailable();
      chunks.push(chunk.value);
    }
    const parsed: unknown = JSON.parse(
      new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)),
    );
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
      throw unavailable();
    return parsed as Record<string, unknown>;
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}

/** No SDK session state, redirects, or application retry of rotating credentials. */
export class BffProviderExchange {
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
      url.hostname.includes('*') ||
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

  password(
    email: string,
    password: string,
    principal: ProviderLimiterPrincipal = { identifier: email },
  ): Promise<BffProviderCredentials> {
    if (!boundedString(email, 320) || !boundedString(password, MAX_TOKEN))
      return Promise.reject(denied());
    return this.exchange('password', { email, password }, principal);
  }

  refresh(
    refreshToken: string,
    userId?: string,
  ): Promise<BffProviderCredentials> {
    if (!boundedString(refreshToken, MAX_TOKEN))
      return Promise.reject(denied());
    return this.exchange(
      'refresh_token',
      { refresh_token: refreshToken },
      providerUserPrincipal(userId),
    );
  }

  private async exchange(
    grant: 'password' | 'refresh_token',
    body: Record<string, string>,
    principal: ProviderLimiterPrincipal | undefined,
  ): Promise<BffProviderCredentials> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.#timeoutMs);
    let rejectedCredentials = false;
    try {
      const response = await this.#fetch(
        `${this.#origin}/auth/v1/token?grant_type=${grant}`,
        providerPrincipalRequest(principal, {
          method: 'POST',
          redirect: 'error',
          credentials: 'omit',
          cache: 'no-store',
          signal: controller.signal,
          headers: {
            apikey: this.#apiKey,
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify(body),
        }),
      );
      if (response.status !== 200) {
        rejectedCredentials = [400, 401, 403].includes(response.status);
        await response.body?.cancel().catch(() => undefined);
        throw unavailable();
      }
      const data = await boundedJson(response);
      if (
        controller.signal.aborted ||
        data.token_type !== 'bearer' ||
        !boundedString(data.access_token, MAX_TOKEN) ||
        !boundedString(data.refresh_token, MAX_TOKEN)
      )
        throw unavailable();
      return {
        accessToken: data.access_token,
        refreshToken: data.refresh_token,
      };
    } catch {
      // Never propagate a provider body, injected transport error or credential.
      if (rejectedCredentials) throw denied();
      throw preprincipalUnavailable('identity_provider_unavailable');
    } finally {
      controller.abort(); // Also cancel rejected/oversized unconsumed bodies.
      clearTimeout(timer);
    }
  }
}
