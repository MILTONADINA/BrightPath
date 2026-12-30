import { promises as dns } from 'node:dns';
import { request as httpsRequest, type RequestOptions } from 'node:https';
import type { LookupFunction } from 'node:net';
import {
  vetResolvedAddresses,
  type WebhookAttemptResult,
  type WebhookVettingDecision,
} from '../common/graph-provider-webhook-delivery-policy-helper';

/**
 * Feature 76 FR-004 transport: resolve once per attempt, vet every answer,
 * then connect ONLY to the vetted address. The `lookup` override hands the
 * socket the vetted literal, so the HTTP client cannot re-resolve the name
 * (closing the DNS-rebinding window that `fetch` after `assertSafeFetchUrl`
 * leaves open). TLS still verifies the certificate against the hostname via
 * SNI/servername. `https.request` never follows redirects.
 */

/** Injectable resolver so tests can play a rebinding DNS server. */
export type WebhookResolver = (
  hostname: string,
) => Promise<ReadonlyArray<{ address: string; family: number }>>;

export const systemWebhookResolver: WebhookResolver = async (hostname) =>
  dns.lookup(hostname, { all: true, verbatim: true });

/** Shared raw transport seam; callers must supply guard-vetted pinned options. */
export const providerEgressTransport = httpsRequest;

/** Destination timeout per attempt (NFR: 5 s). */
export const WEBHOOK_ATTEMPT_TIMEOUT_MS = 5000;

/** Resolve and vet for this attempt; never reuses an earlier answer. */
export async function resolveAndVet(
  rawUrl: string,
  resolver: WebhookResolver,
  previouslyVettedPublic: boolean,
  deadlineAt?: number,
): Promise<WebhookVettingDecision> {
  let host: string;
  try {
    host = new URL(rawUrl).hostname;
  } catch {
    return { allow: false, reason: 'malformed' };
  }
  let answers: ReadonlyArray<{ address: string; family: number }> = [];
  let timer: NodeJS.Timeout | undefined;
  try {
    const lookup = resolver(host.replace(/^\[|\]$/g, ''));
    if (deadlineAt === undefined) {
      // Provider GET/POST wrappers own their existing, independently typed bound.
      answers = await lookup;
    } else {
      const deadline = new Promise<typeof answers>((resolve) => {
        timer = setTimeout(
          () => resolve([]),
          Math.max(0, deadlineAt - Date.now()),
        );
        timer.unref();
      });
      answers = await Promise.race([lookup, deadline]);
    }
  } catch {
    answers = [];
  } finally {
    clearTimeout(timer);
  }
  return vetResolvedAddresses(rawUrl, answers, previouslyVettedPublic);
}

/** A lookup that only ever answers the vetted address (pinning). */
export function pinnedLookup(
  vettedAddress: string,
  family: 4 | 6,
): LookupFunction {
  return (_host: string, options: unknown, callback?: unknown) => {
    const cb = (typeof options === 'function' ? options : callback) as (
      err: NodeJS.ErrnoException | null,
      address: string | Array<{ address: string; family: number }>,
      family?: number,
    ) => void;
    const opts = (typeof options === 'object' && options) as
      { all?: boolean } | false;
    if (opts && opts.all) cb(null, [{ address: vettedAddress, family }]);
    else cb(null, vettedAddress, family);
  };
}

/** Transport seam: tests substitute a recorder that asserts the pinned address. */
export type PinnedPost = (input: {
  url: URL;
  vettedAddress: string;
  family: 4 | 6;
  headers: Record<string, string>;
  body: string;
  timeoutMs: number;
  /** Shared wall-clock expiry captured before destination resolution. */
  deadlineAt?: number;
  /** Bounded response prefix to keep (verification ceremony only). */
  captureBodyBytes?: number;
}) => Promise<WebhookAttemptResult>;

/** Real transport: one HTTPS POST to the pinned address, no redirect following. */
export const pinnedHttpsPost: PinnedPost = ({
  url,
  vettedAddress,
  family,
  headers,
  body,
  timeoutMs,
  deadlineAt = Date.now() + timeoutMs,
  captureBodyBytes = 0,
}) =>
  new Promise<WebhookAttemptResult>((resolve) => {
    const remainingMs = Math.min(timeoutMs, deadlineAt - Date.now());
    if (remainingMs <= 0) {
      resolve({ kind: 'timeout' });
      return;
    }
    const options: RequestOptions = {
      method: 'POST',
      protocol: 'https:',
      hostname: url.hostname,
      port: url.port || 443,
      path: `${url.pathname}${url.search}`,
      headers: {
        ...headers,
        'content-length': String(Buffer.byteLength(body)),
      },
      lookup: pinnedLookup(vettedAddress, family),
      servername: url.hostname,
      timeout: timeoutMs,
    };
    let settled = false;
    const done = (r: WebhookAttemptResult) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve(r);
      }
    };
    const req = httpsRequest(options, (res) => {
      const status = res.statusCode ?? 0;
      if (captureBodyBytes <= 0) {
        res.resume(); // delivery responses are never stored or logged
        done({ kind: 'response', status });
        req.destroy(); // status only: never drain an unbounded discarded body
        return;
      }
      let kept = '';
      res.setEncoding('utf8');
      res.on('data', (chunk: string) => {
        if (kept.length < captureBodyBytes)
          kept += chunk.slice(0, captureBodyBytes - kept.length);
      });
      res.on('end', () => done({ kind: 'response', status, body: kept }));
      res.on('error', () => done({ kind: 'connection_error' }));
    });
    req.on('timeout', () => {
      done({ kind: 'timeout' });
      req.destroy();
    });
    req.on('error', () => done({ kind: 'connection_error' }));
    const timer = setTimeout(() => {
      done({ kind: 'timeout' });
      req.destroy();
    }, remainingMs);
    timer.unref();
    req.end(body);
  });

/** Destination host only (never the path or query) for history and logs. */
export function redactedDestination(rawUrl: string): string {
  try {
    return new URL(rawUrl).host;
  } catch {
    return 'invalid';
  }
}

/** DI tokens so tests bind a rebinding resolver and a recording transport. */
export const WEBHOOK_RESOLVER = 'WEBHOOK_RESOLVER';
export const WEBHOOK_PINNED_POST = 'WEBHOOK_PINNED_POST';
