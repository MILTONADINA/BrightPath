import type { EventEmitter } from 'node:events';
import {
  Agent,
  request as httpsRequest,
  type RequestOptions,
} from 'node:https';
import { isRedirectStatus } from '../common/graph-provider-webhook-delivery-policy-helper';
import {
  pinnedLookup,
  resolveAndVet,
  systemWebhookResolver,
  type WebhookResolver,
} from '../queues/provider-webhook-delivery.helper';

/**
 * INV-SEC-081 egress for tenant-configured payment-gateway endpoints
 * (`collection_url`). The configure DTO can only refuse IP literals; a name is
 * decided here, at the moment of the request: resolve once, refuse unless
 * every answer is a public unicast address, then connect ONLY to the vetted
 * address (pinned lookup, so the HTTP client cannot re-resolve into a
 * rebinding answer). Redirects are never followed.
 */
export class ProviderEgressRefusedError extends Error {
  constructor(reason: string) {
    super(`Blocked provider egress: ${reason}`);
    this.name = 'ProviderEgressRefusedError';
  }
}

/** Bounded provider status body; a gateway status reply is a small JSON. */
const MAX_PROVIDER_BODY_BYTES = 1024 * 1024;

/** The slice of a response/request the guard uses; lets a test double implement it without a cast. */
export interface EgressResponseLike extends EventEmitter {
  statusCode?: number;
  resume(): void;
}
export interface EgressRequestLike extends EventEmitter {
  end(): void;
  destroy(error?: Error): void;
}
export type EgressTransport = (
  options: RequestOptions,
  onResponse: (res: EgressResponseLike) => void,
) => EgressRequestLike;

export type VettedProviderEgress = { url: URL; agent: Agent };

/** Resolve and vet a tenant egress URL; returns an agent pinned to it. */
export async function vetProviderEgress(
  rawUrl: string,
  resolver: WebhookResolver = systemWebhookResolver,
): Promise<VettedProviderEgress> {
  const decision = await resolveAndVet(rawUrl, resolver, false);
  if (!decision.allow) throw new ProviderEgressRefusedError(decision.reason);
  return {
    url: new URL(rawUrl),
    agent: new Agent({
      lookup: pinnedLookup(decision.vettedAddress, decision.family),
    }),
  };
}

export class ProviderEgressTimeoutError extends Error {
  constructor() {
    super('Provider request timed out');
    this.name = 'ProviderEgressTimeoutError';
  }
}

type ProviderEgressInit = {
  headers: Record<string, string>;
  timeoutMs?: number;
  deadlineMs?: number;
  /** Body ceiling; defaults to the small provider-status bound. */
  maxBytes?: number;
};

/**
 * INV-SEC-120: one absolute budget includes DNS and the entire buffered body.
 * Enforce it at the shared entry so an idle timeout cannot bypass the budget.
 */
export async function providerEgressGet(
  rawUrl: string,
  init: ProviderEgressInit,
  resolver: WebhookResolver = systemWebhookResolver,
  transport: EgressTransport = httpsRequest,
): Promise<Response> {
  const timeoutMs = init.timeoutMs ?? 10000;
  let request: EgressRequestLike | undefined;
  let expired = false;
  let timer: NodeJS.Timeout | undefined;
  const deadline = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(
      () => {
        expired = true;
        const error = new ProviderEgressTimeoutError();
        reject(error);
        request?.destroy(error);
      },
      Math.min(init.deadlineMs ?? timeoutMs, timeoutMs),
    );
    timer.unref();
  });
  try {
    return await Promise.race([
      bufferedProviderEgressGet(
        rawUrl,
        { ...init, timeoutMs },
        resolver,
        (options, onResponse) => {
          // A late DNS answer must never open a socket after expiry.
          if (expired) throw new ProviderEgressTimeoutError();
          request = transport(options, onResponse);
          return request;
        },
      ),
      deadline,
    ]);
  } finally {
    clearTimeout(timer);
  }
}

/** One pinned HTTPS GET; a 3xx answer is refused, never followed. */
async function bufferedProviderEgressGet(
  rawUrl: string,
  init: ProviderEgressInit & { timeoutMs: number },
  resolver: WebhookResolver,
  transport: EgressTransport,
): Promise<Response> {
  const { url, agent } = await vetProviderEgress(rawUrl, resolver);
  const maxBytes = init.maxBytes ?? MAX_PROVIDER_BODY_BYTES;
  return new Promise<Response>((resolve, reject) => {
    const req = transport(
      {
        method: 'GET',
        protocol: 'https:',
        hostname: url.hostname,
        port: url.port || 443,
        path: `${url.pathname}${url.search}`,
        headers: init.headers,
        agent,
        servername: url.hostname,
        timeout: init.timeoutMs,
      },
      (res) => {
        res.on('error', reject);
        const status = res.statusCode ?? 0;
        if (isRedirectStatus(status) || status < 200 || status > 599) {
          const error = new ProviderEgressRefusedError(
            isRedirectStatus(status) ? 'redirect' : 'status',
          );
          // Refusal settles the outer deadline; draining could otherwise live forever.
          req.destroy(error);
          reject(error);
          return;
        }
        const chunks: Buffer[] = [];
        let size = 0;
        res.on('data', (chunk: Buffer) => {
          size += chunk.length;
          if (size > maxBytes) {
            req.destroy(new Error('Provider response exceeds the size limit'));
            return;
          }
          chunks.push(chunk);
        });
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          const nullBody = status === 204 || status === 205;
          resolve(new Response(nullBody ? null : text, { status }));
        });
      },
    );
    req.on('timeout', () =>
      req.destroy(new Error('Provider request timed out')),
    );
    req.on('error', reject);
    req.end();
  });
}
