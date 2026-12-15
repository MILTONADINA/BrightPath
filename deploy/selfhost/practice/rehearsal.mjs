import { createHmac, randomUUID, randomBytes } from 'node:crypto';
import { readFileSync, existsSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { request as httpsRequest } from 'node:https';
import { spawnSync } from 'node:child_process';
import { publicationDriver } from './publication-driver.mjs';

const project = 'bp-job-p-92b7';
const allowedRun = '/Users/milto/Projects/BrightPath-runtime/work/bp-job-p-92b7e80ed9-IHIora';
const required = ['EMAIL', 'PASSWORD', 'SUBJECT', 'FACTOR_REF', 'TOTP_KEY'];
export function operatorInputs(env) {
  const missing = required.filter(name => !env[`BP_PRACTICE_OPERATOR_${name}`]);
  if (missing.length) throw new Error(`PRACTICE_OPERATOR_INPUTS_MISSING names=${missing.join(',')} private_file_reads=refused`);
  return Object.fromEntries(required.map(name => [name, env[`BP_PRACTICE_OPERATOR_${name}`]]));
}
export function totp(value, now = Date.now()) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const c of value.toUpperCase().replace(/=+$/, '')) {
    const digit = alphabet.indexOf(c);
    if (digit < 0) throw new Error('PRACTICE_TOTP_ENCODING_INVALID');
    bits += digit.toString(2).padStart(5, '0');
  }
  const key = Buffer.from((bits.match(/.{8}/g) ?? []).map(b => parseInt(b, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(now / 30000)));
  const hash = createHmac('sha1', key).update(counter).digest();
  return String((hash.readUInt32BE(hash[hash.length - 1] & 15) & 0x7fffffff) % 1000000).padStart(6, '0');
}

/** Same-origin request headers. The session cookie rides on every request once
 * set, as a browser sends it; a write adds its CSRF header through `extra`. */
export function practiceHeaders(origin, cookie, extra = {}) {
  return { Host: origin.host, Origin: origin.origin, 'Content-Type': 'application/json',
    'Sec-Fetch-Site': 'same-origin', 'Sec-Fetch-Mode': 'cors', 'Sec-Fetch-Dest': 'empty',
    ...(cookie ? { Cookie: cookie } : {}), ...extra };
}

export async function main(run, action, env = process.env) {
  if (resolve(run) !== allowedRun || process.cwd() !== join(allowedRun, 'repo')) throw new Error('PRACTICE_DRIVER_SCOPE_REFUSED');
  if (!['preflight', 'admit-artifact', 'recover', 'publication', 'cohort', 'provision-onboard', 'sections-12-14'].includes(action)) throw new Error('PRACTICE_DRIVER_ACTION_REFUSED');
  // No private files, existing session captures, .env, or secrets.json are read.
  // The custodian injects the existing operator's inputs through the environment.
  const account = operatorInputs(env);
  if (action === 'preflight') { console.log('PRACTICE_DRIVER_PREFLIGHT inputs=present private_file_reads=none'); return; }
  const publicConfig = JSON.parse(readFileSync(join(run, 'public.json'), 'utf8'));
  const origin = new URL(publicConfig.origin);
  if (publicConfig.project !== project || origin.protocol !== 'https:' || origin.hostname !== 'bp-job.localhost' || Number(origin.port) !== publicConfig.proxyPort) throw new Error('PRACTICE_ORIGIN_REFUSED');
  const ca = readFileSync(join(run, 'certs/leaf.crt'));
  function client() {
    const session = { cookie: '', csrf: '', write: () => ({ Cookie: session.cookie, 'X-BP-CSRF': session.csrf }) };
    session.request = (method, path, options = {}) => new Promise((ok, no) => {
      if (!path.startsWith('/api/v1/')) return no(new Error('PRACTICE_PATH_REFUSED'));
      const q = httpsRequest({ hostname: '127.0.0.1', port: publicConfig.proxyPort, method, path, ca,
        headers: practiceHeaders(origin, session.cookie, options.headers) }, r => {
        let raw = '';
        r.on('data', b => { raw += b; });
        r.on('end', () => {
          let json;
          try { json = JSON.parse(raw); } catch { json = null; }
          const body = json?.data ?? json;
          const cookie = (r.headers['set-cookie'] ?? []).find(c => c.startsWith('__Host-bp_session='));
          if (cookie) session.cookie = cookie.split(';')[0];
          if (body?.csrfToken) session.csrf = body.csrfToken;
          console.log(`PRACTICE_HTTP method=${method} path=${path} status=${r.statusCode} code=${json?.error?.code ?? json?.code ?? 'none'}`);
          ok({ status: r.statusCode, json });
        });
      });
      q.setTimeout(20000, () => q.destroy(new Error('PRACTICE_REQUEST_TIMEOUT')));
      q.on('error', () => no(new Error('PRACTICE_TRANSPORT_FAILED')));
      q.end(options.body ? JSON.stringify(options.body) : undefined);
    });
    return session;
  }
  const operator = client();
  async function login(session, email, password) {
    const r = await session.request('POST', '/api/v1/auth/web-session/login', { body: { email, password } });
    if (r.status !== 200 || !session.cookie || !session.csrf) throw new Error('PRACTICE_LOGIN_REFUSED');
    return session;
  }
  await login(operator, account.EMAIL, account.PASSWORD);
  const elevate = async (purpose, bound_operation, binding = {}) => {
    await new Promise(ok => setTimeout(ok, 30000 - Date.now() % 30000 + 1000));
    const r = await operator.request('POST', '/api/v1/auth/web-session/elevate', { headers: operator.write(), body: {
      purpose, ...(bound_operation ? { bound_operation } : {}), ...binding,
      password: account.PASSWORD, factor_ref: account.FACTOR_REF, code: totp(account.TOTP_KEY),
    } });
    if (r.status !== 200) throw new Error('PRACTICE_STEP_UP_REFUSED');
  };
  const bind = async (kind, body) => {
    // Pure exported binding functions from THIS running backend. No DB writes,
    // credential reads, signing or activation takes place in this computation.
    const program = `let raw='';process.stdin.on('data',b=>raw+=b);process.stdin.on('end',()=>{
const {kind,body}=JSON.parse(raw);
const {sha256Digest}=require('./dist/release-authority/release-authority-canonical.helper');
const {manifestDigest}=require('./dist/release-authority/manifest-admission.helper');
const {deploymentTargetKey}=require('./dist/release-authority/release-authority.types');
let out;
if(kind==='manifest-identity'){const b=JSON.parse(body.document).body;out={target_key:deploymentTargetKey(b.target),manifest_digest:manifestDigest(b)};}
else if(kind==='lookup')out={evidence_digest:sha256Digest(body.intent_id),idempotency_key:body.intent_id};
else if(kind==='transition'||kind==='recover'){const t=require('./dist/release-authority/release-authority-transition.helper');const r={...body,owner_receipt:body.owner_receipt??null,anti_rollback_receipt:body.anti_rollback_receipt??null,...(kind==='recover'?{recovery:true}:{})};out={evidence_digest:t.transitionRequestDigest(r),idempotency_key:t.transitionIdempotencyKey(r)};}
else if(kind==='provision'){const b=require('./dist/domain-persistence/tenant-provisioning-elevation.helper').provisioningBinding(body);out={evidence_digest:b.evidenceDigest,idempotency_key:b.idempotencyKey};}
else{const {admissionIdempotencyKey}=require('./dist/release-authority/release-authority-admission-write.helper');const digest=sha256Digest(body.document);out={evidence_digest:digest,idempotency_key:admissionIdempotencyKey(kind==='admit-artifact'?'ADMIT_ARTIFACT':'ADMIT',deploymentTargetKey(JSON.parse(body.document).body.target),digest,body)};}
process.stdout.write(JSON.stringify(out));});`;
    const result = spawnSync('docker', ['compose', '--env-file', '/dev/null', '--project-name', project, '--file', join(run, 'compose.json'), 'exec', '-T', 'backend', 'node', '-e', program], { input: JSON.stringify({ kind, body }), encoding: 'utf8', timeout: 30000 });
    if (result.status !== 0) throw new Error('PRACTICE_BINDING_COMPUTATION_FAILED');
    return JSON.parse(result.stdout);
  };
  const document = name => {
    if (!/^[a-z-]+(?:\.signed)?\.json$/.test(name)) throw new Error('PRACTICE_DOCUMENT_REFUSED');
    return readFileSync(join(run, 'root', name), 'utf8');
  };
  const driver = publicationDriver({ operator, elevate, bind, document, actor: account.SUBJECT });
  if (action === 'admit-artifact') await driver.admitArtifact();
  if (action === 'recover') await driver.recover(JSON.parse(readFileSync(join(run, 'recovery-transition.public.json'), 'utf8')));
  if (['publication', 'sections-12-14'].includes(action)) await driver.publication();
  if (['cohort', 'sections-12-14'].includes(action)) await driver.cohort();
  if (['provision-onboard', 'sections-12-14'].includes(action)) {
    const path = join(run, 'publication-provision.public.json');
    const provisionBody = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {
      owner_contact_email: `school-owner@${project}.example`, country_code: 'KE', institution_type: 'k12', institution_name: 'Practice First School', legal_ack: true, topology: 'STANDALONE', intent_id: randomUUID(),
    };
    if (!existsSync(path)) writeFileSync(path, JSON.stringify(provisionBody), { mode: 0o600, flag: 'wx' });
    const provisioned = await driver.provision(provisionBody);
    const school = JSON.parse(document('school-profile.signed.json')).body.scope;
    if (school.tenant_id !== provisioned.tenant_id || school.leaf_school_id !== provisioned.organization_ids?.[0]) throw new Error('PRACTICE_PROVISION_SCOPE_MISMATCH');
    const anonymous = client();
    await driver.onboarding({ request: anonymous.request, signIn: (email, password) => login(client(), email, password),
      portalOrigin: origin.origin, tenantId: provisioned.tenant_id, schoolId: provisioned.organization_ids[0],
      email: `administrator-${randomUUID()}@${project}.example`, password: randomBytes(32).toString('base64url'), issueIntentId: randomUUID(), setupIntentId: randomUUID(),
      sameOrigin: {},
    });
    console.log('PRACTICE_ONBOARDING setup=complete administrator_sign_in=verified');
  }
}
if (process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname)) {
  main(process.argv[2] ?? '', process.argv[3]).catch(error => { console.error(error.message); process.exitCode = 1; });
}
