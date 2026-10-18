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
      const name = separator < 0 ? item : item.slice(0, separator).trim();
      if (name !== BFF_COOKIE) continue;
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

  private assertBrowserRequest(request: HttpRequest): boolean {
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
    return safe;
  }

  /**
   * Ceremony/transition intake for login, logout and the CSRF probe: exact
   * Origin, Fetch Metadata, no Authorization header at all, and JSON bodies on
   * writes. A presented cookie is never authority here. A cookie that no longer
   * parses (for example a retired key version) is reported as absent so the
   * ceremony can replace or clear it; ordinary requests keep denying it.
   */
  assertCeremonyRequest(request: HttpRequest): string | null {
    this.singleHeaders(request);
    if (request.headers.authorization !== undefined) deny();
    const safe = this.assertBrowserRequest(request);
    const type = request.headers['content-type'];
    // A form submission always declares its type; a body-less fetch may omit it.
    if (
      !safe &&
      type !== undefined &&
      String(type).split(';')[0].trim().toLowerCase() !== 'application/json'
    )
      deny();
    try {
      return this.sessionHandle(request);
    } catch {
      return null;
    }
  }

  assertRequest(request: HttpRequest, handle: string): void {
    if (this.sessionHandle(request) !== handle) deny();
    const headers = request.headers;
    const safe = this.assertBrowserRequest(request);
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
