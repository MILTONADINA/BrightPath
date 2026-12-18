// Runs inside stack P. No filesystem writes; all effects are supplied by transport.
import { randomBytes, createHmac } from 'node:crypto';

const refuse = () => { throw new Error('PRACTICE_CUSTODIAN_REFUSED'); };
const present = value => typeof value === 'string' && value.length > 0;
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

export async function createOperator(t, env, bootstrap, entropy = randomBytes) {
  // GoTrue, not SQL or a locally substituted seed, generates the enrolled TOTP
  // secret. Its enrolment reply is the only usable source of that secret.
  if (!present(env.SUPABASE_SERVICE_ROLE_KEY) || !present(env.DATABASE_URL) || !present(env.BFF_PORTAL_ORIGIN)) refuse();
  const EMAIL = `custodian-${entropy(16).toString('hex')}@practice.example`;
  const PASSWORD = `${entropy(32).toString('base64url')}!9a`;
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
  const result = await bootstrap(['--provider-subject', SUBJECT, '--provider-factor-id', factor.id,
    '--database-url-env', 'DATABASE_URL', '--secret-env', 'BP_BOOTSTRAP_CONFIRMATION',
    '--reason', 'fresh practice first operator'], grantEnv, line => {
    if (/^HOSTED_BOOTSTRAP_GRANTED grant_id=\S+$/.test(line)) granted = true;
    const match = /^HOSTED_BOOTSTRAP_FACTOR_BOUND binding_id=(\S+)$/.exec(line);
    if (match) binding = match[1];
  });
  if (result !== 0 || !granted || !present(binding)) refuse();
  // Runbook step 10: a repeat of the same protected CLI must refuse (generic
  // HOSTED_BOOTSTRAP_REFUSED, exit 1) and write nothing. Its refusal is atomic,
  // so the grant/binding/audit counts the lifecycle readback shows stay unchanged.
  const repeated = [];
  const again = await bootstrap(['--provider-subject', SUBJECT, '--provider-factor-id', factor.id,
    '--database-url-env', 'DATABASE_URL', '--secret-env', 'BP_BOOTSTRAP_CONFIRMATION',
    '--reason', 'fresh practice first operator repeat must refuse'], grantEnv, line => { repeated.push(line); });
  if (again !== 1 || repeated.length !== 1 || repeated[0] !== 'HOSTED_BOOTSTRAP_REFUSED') refuse();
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
