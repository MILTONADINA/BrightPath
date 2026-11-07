// INV-SEC-053: the one place that decides whether local tooling may talk to a
// Supabase URL. Pure: no network, no file reads. Consumers call it before they
// import a client library or create one.
//
// Rules:
//  - a loopback URL (127.0.0.1, localhost, [::1]) is the local stack and is accepted;
//  - the production project is refused by reference, with no override;
//  - any other (hosted) URL is refused unless ALLOW_HOSTED_SUPABASE_TARGET is
//    exactly "true", which the owner sets for a non-production hosted project;
//  - a missing or unparseable URL is refused rather than defaulted.

export const LOCAL_SUPABASE_API_URL = 'http://127.0.0.1:54321';
export const HOSTED_OPT_IN_VARIABLE = 'ALLOW_HOSTED_SUPABASE_TARGET';
export const PRODUCTION_PROJECT_REF = 'goyccjlekcczyyjipcqx';

const LOOPBACK_HOSTNAMES = new Set(['127.0.0.1', 'localhost', '[::1]']);

function parseUrl(value) {
  try {
    return new URL(value);
  } catch {
    return null;
  }
}

export function isLocalSupabaseUrl(value) {
  if (typeof value !== 'string' || value.trim() === '') return false;
  const url = parseUrl(value.trim());
  return Boolean(url) && (url.protocol === 'http:' || url.protocol === 'https:') && LOOPBACK_HOSTNAMES.has(url.hostname);
}

export function assertLocalSupabaseTarget(value, env = {}) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`REFUSED: no Supabase URL is set. Use ${LOCAL_SUPABASE_API_URL} (supabase start).`);
  }
  const trimmed = value.trim();
  const url = parseUrl(trimmed);
  if (!url) {
    throw new Error('REFUSED: the Supabase URL is not a valid URL.');
  }
  if (url.hostname.toLowerCase().includes(PRODUCTION_PROJECT_REF)) {
    throw new Error('REFUSED: the Supabase URL names the production project. There is no override.');
  }
  if (isLocalSupabaseUrl(trimmed)) return trimmed;
  if (env[HOSTED_OPT_IN_VARIABLE] === 'true') return trimmed;
  throw new Error(
    `REFUSED: the Supabase URL names a hosted project (${url.hostname}). Tooling targets the local stack by default; ` +
      `set ${HOSTED_OPT_IN_VARIABLE}=true only for a non-production hosted project.`,
  );
}
