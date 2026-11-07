/**
 * Same-origin `/api` proxy for the Cloudflare Pages deployment (INV-SEC-049).
 *
 * The portal calls `/api/...` on its own origin. This forwards the request to
 * the backend origin named by the BACKEND_ORIGIN Pages variable, keeping the
 * path and query intact. Cookie, Origin, Fetch Metadata and the CSRF header
 * pass through byte-for-byte because the backend's CSRF and Origin checks
 * depend on them. The portal Host is NOT forwarded; the upstream URL carries
 * the backend host, and the original host is kept in X-Forwarded-Host.
 * Redirects are returned to the browser, never followed here.
 */

export interface ApiProxyEnv {
  BACKEND_ORIGIN?: string;
}

const HOP_BY_HOP_HEADERS = new Set([
  'connection',
  'keep-alive',
  'proxy-connection',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
  'host',
]);

/**
 * Client-supplied address and forwarding headers. A browser may send any of
 * these, so none reaches the upstream: the backend's `trust proxy` hop and its
 * rate limiter key on the address this Function vouches for, not on input
 * (INV-SEC-050).
 */
const CLIENT_FORWARDING_HEADERS = new Set([
  'forwarded',
  'x-forwarded-for',
  'x-forwarded-host',
  'x-forwarded-proto',
  'x-forwarded-port',
  'x-forwarded-server',
  'x-real-ip',
  'x-client-ip',
  'true-client-ip',
  'x-vercel-forwarded-for',
  'cf-connecting-ip',
  'cf-connecting-ipv6',
]);

// Canonical dotted-quad only: each octet 0-255 with no leading zero. A leading
// zero ("010") is octal to inet_aton-style parsers (ipaddr.js reads 010.1.1.1 as
// 8.1.1.1), so a non-canonical form would be recorded as a different address.
const IPV4_OCTET = '(25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)';
const IPV4_PATTERN = new RegExp(`^${IPV4_OCTET}(\\.${IPV4_OCTET}){3}$`);

function isIpAddress(value: string): boolean {
  if (IPV4_PATTERN.test(value)) return true;
  // IPv6: the WHATWG URL parser (present in workerd and Node) validates a
  // bracketed host strictly, so ':::', a port suffix or a zone id are refused.
  if (!value.includes(':') || !/^[0-9A-Fa-f:.]+$/.test(value)) return false;
  try {
    new URL(`http://[${value}]/`);
    return true;
  } catch {
    return false;
  }
}

/**
 * fetch() hands back a decoded body but keeps the upstream Content-Encoding and
 * Content-Length, which then describe bytes this response no longer carries.
 */
const DECODED_BODY_HEADERS = new Set(['content-encoding', 'content-length']);

const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1']);
const BODYLESS_METHODS = new Set(['GET', 'HEAD']);

/** Parses BACKEND_ORIGIN. Only https (or plain http to loopback for local dev) origins without a path are accepted. */
export function resolveBackendOrigin(raw: string | undefined): URL | null {
  if (!raw) return null;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  const secure = url.protocol === 'https:';
  const loopback = url.protocol === 'http:' && LOCAL_HOSTNAMES.has(url.hostname);
  if (!secure && !loopback) return null;
  if (url.pathname !== '/' || url.search || url.hash || url.username || url.password) return null;
  return url;
}

function unavailable(): Response {
  return new Response(JSON.stringify({ error: 'Service unavailable' }), {
    status: 503,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

export async function proxyApiRequest(
  request: Request,
  env: ApiProxyEnv,
  fetcher: typeof fetch = fetch,
): Promise<Response> {
  const backend = resolveBackendOrigin(env.BACKEND_ORIGIN);
  if (!backend) return unavailable();

  const incoming = new URL(request.url);
  if (incoming.pathname !== '/api' && !incoming.pathname.startsWith('/api/')) {
    return new Response(JSON.stringify({ error: 'Not found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  }

  const headers = new Headers();
  request.headers.forEach((value, name) => {
    const lower = name.toLowerCase();
    if (!HOP_BY_HOP_HEADERS.has(lower) && !CLIENT_FORWARDING_HEADERS.has(lower)) headers.set(name, value);
  });
  // Cloudflare sets CF-Connecting-IP on the edge-to-Function hop. It is the only
  // client address this Function vouches for; with no valid value, no XFF is sent.
  const clientIp = (request.headers.get('cf-connecting-ip') ?? '').trim();
  if (isIpAddress(clientIp)) headers.set('X-Forwarded-For', clientIp);
  headers.set('X-Forwarded-Host', incoming.host);
  headers.set('X-Forwarded-Proto', incoming.protocol.replace(':', ''));

  const method = request.method.toUpperCase();
  const init: RequestInit & { duplex?: 'half' } = {
    method,
    headers,
    redirect: 'manual',
  };
  if (!BODYLESS_METHODS.has(method)) {
    init.body = request.body;
    init.duplex = 'half';
  }

  const target = new URL(incoming.pathname + incoming.search, backend);
  const upstream = await fetcher(target, init);
  const responseHeaders = new Headers();
  upstream.headers.forEach((value, name) => {
    if (!DECODED_BODY_HEADERS.has(name.toLowerCase())) responseHeaders.append(name, value);
  });
  // Headers.forEach joins repeated Set-Cookie values; re-add them one by one.
  const setCookies = upstream.headers.getSetCookie?.() ?? [];
  if (setCookies.length > 0) {
    responseHeaders.delete('set-cookie');
    for (const cookie of setCookies) responseHeaders.append('set-cookie', cookie);
  }
  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: responseHeaders,
  });
}
