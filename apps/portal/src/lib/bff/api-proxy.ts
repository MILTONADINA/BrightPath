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
    if (!HOP_BY_HOP_HEADERS.has(name.toLowerCase())) headers.set(name, value);
  });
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
  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: upstream.headers,
  });
}
