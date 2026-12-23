// Runs inside stack P. No filesystem writes; all effects are supplied by transport.
import { randomBytes, createHmac } from 'node:crypto';

const refuse = () => { throw new Error('PRACTICE_CUSTODIAN_REFUSED'); };
const present = value => typeof value === 'string' && value.length > 0;
// Keep 32 random bytes; guarantee the backend's required character classes
// independently of the random base64url encoding. Never log the result.
export function generatePracticePassword(entropy = randomBytes) {
  return `${entropy(32).toString('base64url')}Aa9!`;
}
export function code(secret, now) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const c of secret) {
    const n = alphabet.indexOf(c);
    if (n < 0) refuse();
    bits += n.toString(2).padStart(5, '0');
  }
  const bytes = Buffer.from((bits.match(/.{8}/g) ?? []).map(b => parseInt(b, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(now / 30000)));
  const mac = createHmac('sha1', bytes).update(counter).digest();
  return String((mac.readUInt32BE(mac[mac.length - 1] & 15) & 0x7fffffff) % 1000000).padStart(6, '0');
}

// The runbook appendix operator-readback counts (rehearsal `operator-repeat`), parameterised.
// t.counts runs it inside a READ ONLY transaction and returns the one json row.
export const COUNT_KEYS = ['operator', 'release_owner', 'operator_audits', 'owner_audits', 'bootstrap_bindings', 'binding_audits'];
export const BOOTSTRAP_COUNTS_SQL = `SELECT json_build_object(
 'operator', (SELECT count(*) FROM public.access_grants WHERE principal_id=$1::uuid AND scope_kind='PLATFORM' AND role='platform_operator' AND status='ACTIVE' AND NOT delegable AND mfa_condition='REQUIRED'),
 'release_owner', (SELECT count(*) FROM public.access_grants WHERE principal_id=$1::uuid AND scope_kind='PLATFORM' AND role='platform_release_owner' AND status='ACTIVE' AND NOT delegable AND mfa_condition='REQUIRED'),
 'operator_audits', (SELECT count(*) FROM public.control_plane_audit_facts WHERE action='access.platform_grant.bootstrapped'),
 'owner_audits', (SELECT count(*) FROM public.control_plane_audit_facts WHERE action='access.release_owner_grant.bootstrapped'),
 'bootstrap_bindings', (SELECT count(*) FROM public.mfa_factor_bindings WHERE user_id=$1::uuid AND provider_factor_id=$2 AND status='ACTIVE' AND provenance='BOOTSTRAP'),
 'binding_audits', (SELECT count(*) FROM public.control_plane_audit_facts WHERE action='access.mfa_factor_binding.bootstrapped')) AS counts`;
async function bootstrapCounts(t, subject, factorId) {
  const row = await t.counts(BOOTSTRAP_COUNTS_SQL, [subject, factorId]);
  const counts = Object.fromEntries(COUNT_KEYS.map(k => [k, Number(row?.[k])]));
  if (Object.keys(row ?? {}).length !== COUNT_KEYS.length || COUNT_KEYS.some(k => !Number.isInteger(counts[k]))) refuse();
  return counts;
}

export async function createOperator(t, env, bootstrap, entropy = randomBytes) {
  // GoTrue, not SQL or a locally substituted seed, generates the enrolled TOTP
  // secret. Its enrolment reply is the only usable source of that secret.
  if (!present(env.SUPABASE_SERVICE_ROLE_KEY) || !present(env.DATABASE_URL) || !present(env.BFF_PORTAL_ORIGIN)) refuse();
  const EMAIL = `custodian-${entropy(16).toString('hex')}@practice.example`;
  const PASSWORD = generatePracticePassword(entropy);
  const api = async (path, body, bearer = env.SUPABASE_SERVICE_ROLE_KEY) => {
    const r = await t.http(`http://auth:9999${path}`, { method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${bearer}` }, body: JSON.stringify(body) });
    if (!r.ok) refuse();
    return r.json();
  };
  const user = await api('/admin/users', { email: EMAIL, password: PASSWORD, email_confirm: true });
  const SUBJECT = user.id;
  if (!present(SUBJECT)) refuse();
  const session = await api('/token?grant_type=password', { email: EMAIL, password: PASSWORD });
  if (!present(session.access_token)) refuse();
  const factor = await api('/factors', { factor_type: 'totp', friendly_name: 'practice-custodian' }, session.access_token);
  const TOTP_KEY = factor.totp?.secret;
  if (!present(factor.id) || !present(TOTP_KEY) || !/^[A-Z2-7]+$/.test(TOTP_KEY)) refuse();
  const challenge = await api(`/factors/${factor.id}/challenge`, {}, session.access_token);
  if (!present(challenge.id)) refuse();
  await api(`/factors/${factor.id}/verify`, { challenge_id: challenge.id, code: code(TOTP_KEY, t.now()) }, session.access_token);
  // Call the canonical CLI entry function in-process: even subject/factor IDs
  // never appear in an OS argv. The expected and confirmation names differ.
  const confirmation = entropy(32).toString('hex');
  const grantEnv = { ...env, NODE_ENV: 'production',
    BRIGHTPATH_BOOTSTRAP_DATABASE_HOST: new URL(env.DATABASE_URL).hostname,
    BRIGHTPATH_HOSTED_BOOTSTRAP_SECRET: confirmation, BP_BOOTSTRAP_CONFIRMATION: confirmation };
  let granted = false, binding;
  const bootstrapArgv = ['--provider-subject', SUBJECT, '--provider-factor-id', factor.id,
    '--database-url-env', 'DATABASE_URL', '--secret-env', 'BP_BOOTSTRAP_CONFIRMATION',
    '--reason', 'fresh practice first operator'];
  const result = await bootstrap([...bootstrapArgv], grantEnv, line => {
    if (/^HOSTED_BOOTSTRAP_GRANTED grant_id=\S+$/.test(line)) granted = true;
    const match = /^HOSTED_BOOTSTRAP_FACTOR_BOUND binding_id=(\S+)$/.exec(line);
    if (match) binding = match[1];
  });
  if (result !== 0 || !granted || !present(binding)) refuse();
  // Runbook step 10: a repeat of the same protected CLI must refuse (generic
  // HOSTED_BOOTSTRAP_REFUSED, exit 1) and write nothing. The CLI prints that one
  // line from a catch-all (connection failures too), so the refusal alone proves
  // only "refused"; "wrote nothing" is the grant/binding/audit counts, read
  // read-only before and after the repeat, being identical.
  const before = await bootstrapCounts(t, SUBJECT, factor.id);
  if (before.operator !== 1 || before.release_owner !== 1 || before.bootstrap_bindings !== 1) refuse();
  const repeated = [];
  const again = await bootstrap([...bootstrapArgv], grantEnv, line => { repeated.push(line); });
  if (again !== 1 || repeated.length !== 1 || repeated[0] !== 'HOSTED_BOOTSTRAP_REFUSED') refuse();
  const after = await bootstrapCounts(t, SUBJECT, factor.id);
  if (COUNT_KEYS.some(k => after[k] !== before[k])) refuse();
  const browser = { Origin: env.BFF_PORTAL_ORIGIN,
    'Sec-Fetch-Site': 'same-origin', 'Sec-Fetch-Mode': 'cors', 'Sec-Fetch-Dest': 'empty' };
  const login = await t.http('http://127.0.0.1:3000/api/v1/auth/web-session/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...browser },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }) });
  if (!login.ok) refuse();
  const cookie = login.headers.getSetCookie().find(c => c.startsWith('__Host-bp_session='))?.split(';')[0];
  if (!present(cookie)) refuse();
  // The web-session factor reference is the grant's bound binding id. The driver
  // never reads GET /auth/web-session/mfa/factors (catalogued since batch 79 as
  // auth.bff.web_session_mfa_factors, but not in the operator's PUBLICATION
  // profile); its first step-up checks this reference against the account's
  // active bindings and fails closed.
  return { EMAIL, PASSWORD, SUBJECT, FACTOR_REF: binding, TOTP_KEY };
}
