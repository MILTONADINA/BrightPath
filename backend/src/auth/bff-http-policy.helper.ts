import { ForbiddenException } from '@nestjs/common';
import { timingSafeEqual } from 'node:crypto';
import type { Request } from 'express';
import type { BffSessionCrypto } from './bff-session-crypto.helper';

export const BFF_COOKIE = '__Host-bp_session';
export const BFF_PRIVATE_HEADERS = Object.freeze({
  'Cache-Control': 'private, no-store',
  'CDN-Cache-Control': 'no-store',
  'Vercel-CDN-Cache-Control': 'no-store',
  Pragma: 'no-cache',
});
type HttpRequest = Pick<Request, 'headers' | 'rawHeaders' | 'method'>;
/**
 * The cookie name of one `;`-separated part of a Cookie header, exactly as
 * `BffHttpPolicy.sessionHandle` reads it: the part trimmed, then the text
 * before its first `=` trimmed, or the whole part when it has no `=`.
 */
export function cookiePartName(part: string): string {
  const item = part.trim();
  const separator = item.indexOf('=');
  return separator < 0 ? item : item.slice(0, separator).trim();
}

/**
 * The ONE predicate for "this request carries the portal session cookie",
 * shared by the policy, the intake gate's ambiguity refusal and the credential
 * channel guard so they cannot disagree on a shape. A malformed portal cookie
 * (space before `=`, no `=`) is still present: the policy refuses it, it is
 * never read as anonymous.
 */
export function hasSessionCookie(cookie: unknown): boolean {
  return (
    typeof cookie === 'string' &&
    cookie.split(';').some((part) => cookiePartName(part) === BFF_COOKIE)
  );
}

const deny = (): never => {
  throw new ForbiddenException('Web session request refused');
};
const sensitive = new Set([
  'cookie',
  'authorization',
  'origin',
  'sec-fetch-site',
  'sec-fetch-mode',
  'sec-fetch-dest',
  'x-bp-csrf',
]);

/** Ordinary same-origin API requests only; not an OAuth/login ceremony policy. */
export class BffHttpPolicy {
  readonly #origin: string;
  readonly #maxAgeSeconds: number;

  constructor(
    origin: string,
    maxAgeSeconds: number,
    private readonly crypto: BffSessionCrypto,
  ) {
    let url: URL;
    try {
      url = new URL(origin);
    } catch {
      throw new Error('Invalid BFF HTTP policy');
    }
    if (
      origin.length > 2048 ||
      url.protocol !== 'https:' ||
      url.origin !== origin ||
      url.username ||
      url.password ||
      url.hostname.includes('*') ||
      !Number.isSafeInteger(maxAgeSeconds) ||
      maxAgeSeconds < 1 ||
      maxAgeSeconds > 2147483647
    )
      throw new Error('Invalid BFF HTTP policy');
    this.#origin = origin;
    this.#maxAgeSeconds = maxAgeSeconds;
  }

  private singleHeaders(request: HttpRequest): void {
    const seen = new Set<string>();
    if (!Array.isArray(request.rawHeaders) || request.rawHeaders.length % 2)
      deny();
    for (let i = 0; i < request.rawHeaders.length; i += 2) {
      const name = request.rawHeaders[i].toLowerCase();
      if (!sensitive.has(name)) continue;
      if (seen.has(name) || request.headers[name] !== request.rawHeaders[i + 1])
        deny();
      seen.add(name);
    }
    for (const name of sensitive) {
      const value = request.headers[name];
      if (
        value !== undefined &&
        (!seen.has(name) || typeof value !== 'string' || value.length > 8192)
      )
        deny();
    }
  }

  /** Null means no portal credential; a malformed supplied cookie never means anonymous. */
  sessionHandle(request: HttpRequest): string | null {
    this.singleHeaders(request);
    const cookie = request.headers.cookie;
    if (cookie === undefined) return null;
    let handle: string | null = null;
    for (const part of cookie.split(';')) {
      const item = part.trim();
      const separator = item.indexOf('=');
      if (cookiePartName(part) !== BFF_COOKIE) continue;
      if (
        handle !== null ||
        separator < 0 ||
        item.slice(0, separator) !== BFF_COOKIE
      )
        deny();
      handle = item.slice(separator + 1);
      try {
        this.crypto.digestHandle(handle);
      } catch {
        deny();
      }
    }
    if (handle !== null && request.headers.authorization !== undefined) deny();
    return handle;
  }

  assertRequest(request: HttpRequest, handle: string): void {
    if (this.sessionHandle(request) !== handle) deny();
    const headers = request.headers;
    if (
      headers['sec-fetch-site'] !== 'same-origin' ||
      !['cors', 'same-origin'].includes(String(headers['sec-fetch-mode'])) ||
      headers['sec-fetch-dest'] !== 'empty'
    )
      deny();
    const safe = request.method === 'GET' || request.method === 'HEAD';
    if (
      (!safe || headers.origin !== undefined) &&
      headers.origin !== this.#origin
    )
      deny();
    if (request.method === 'OPTIONS') deny();
    if (!safe) {
      const supplied = headers['x-bp-csrf'];
      if (typeof supplied !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(supplied))
        deny();
      const expected = this.csrfToken(handle);
      if (
        !timingSafeEqual(Buffer.from(supplied as string), Buffer.from(expected))
      )
        deny();
    }
  }

  /**
   * Login ceremony proof: no portal session exists yet, so there is no CSRF
   * value. Origin and Fetch Metadata still deny cross-site form/fetch posts.
   */
  assertAnonymousUnsafe(request: HttpRequest): void {
    const headers = request.headers;
    if (
      headers['sec-fetch-site'] !== 'same-origin' ||
      !['cors', 'same-origin'].includes(String(headers['sec-fetch-mode'])) ||
      headers['sec-fetch-dest'] !== 'empty' ||
      headers.origin !== this.#origin
    )
      deny();
  }

  csrfToken(handle: string): string {
    try {
      return this.crypto.csrfToken(handle, this.#origin);
    } catch {
      return deny();
    }
  }

  sessionCookie(handle: string, expiresAt: Date, now: Date): string {
    try {
      this.crypto.digestHandle(handle);
    } catch {
      return deny();
    }
    const age = Math.floor((expiresAt.getTime() - now.getTime()) / 1000);
    if (!Number.isSafeInteger(age) || age < 1 || age > this.#maxAgeSeconds)
      deny();
    return `${BFF_COOKIE}=${handle}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${age}; Expires=${expiresAt.toUTCString()}`;
  }

  clearCookie(): string {
    return `${BFF_COOKIE}=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT`;
  }
}
