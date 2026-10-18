const LOOPBACK_HOSTS = new Set(['127.0.0.1', '::1', 'localhost']);
const PRODUCTION_HOSTS = new Set([
  'bright-path-ten.vercel.app',
  'brightpath-backend-delta.vercel.app',
  'marketing-plum-sigma.vercel.app',
  'goyccjlekcczyyjipcqx.supabase.co',
]);

function required(env, name) {
  const value = env[name]?.trim();
  if (!value) throw new Error(`${name} is required; credentials must not live in source`);
  return value;
}

export function resolveCrawlConfig(env = process.env) {
  const rawBase = env.BRIGHTPATH_CRAWL_BASE_URL?.trim() || 'http://127.0.0.1:8080';
  let base;
  try {
    base = new URL(rawBase);
  } catch {
    throw new Error('BRIGHTPATH_CRAWL_BASE_URL must be an absolute HTTP(S) URL');
  }
  if (!['http:', 'https:'].includes(base.protocol) || base.username || base.password) {
    throw new Error('BRIGHTPATH_CRAWL_BASE_URL must be credential-free HTTP(S)');
  }
  if (base.pathname !== '/' || base.search || base.hash) {
    throw new Error('BRIGHTPATH_CRAWL_BASE_URL must contain only scheme, host, and optional port');
  }
  const hostname = base.hostname.toLowerCase();
  if (PRODUCTION_HOSTS.has(hostname)) {
    throw new Error(`crawl target is a protected production host: ${hostname}`);
  }
  const local = LOOPBACK_HOSTS.has(hostname);
  if (!local && env.BRIGHTPATH_CRAWL_STAGING_APPROVED !== 'true') {
    throw new Error('non-loopback crawl requires BRIGHTPATH_CRAWL_STAGING_APPROVED=true');
  }
  if (local && base.protocol !== 'http:') {
    throw new Error('loopback crawl uses the local HTTP development endpoint');
  }
  if (!local && base.protocol !== 'https:') {
    throw new Error('staging crawl requires HTTPS');
  }
  return Object.freeze({
    baseUrl: base.origin,
    email: required(env, 'BRIGHTPATH_CRAWL_EMAIL'),
    password: required(env, 'BRIGHTPATH_CRAWL_PASSWORD'),
    environment: local ? 'local' : 'staging',
  });
}
