import { createHash, createPublicKey, generateKeyPairSync, sign, verify } from 'node:crypto';
import { existsSync, realpathSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { resolve, relative, dirname, basename, join, isAbsolute } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
// Node >=22.19 (package.json engines) loads this file directly: types are stripped
// and it imports nothing.
import { LIST_A_OPERATION_IDS } from '../../../backend/src/auth/role-grants/first-school-role.catalogue.ts';

// Request catalogue. The staging loader admits the identity rows today; the finance rows are
// accepted here so a locally signed FIRST_SCHOOL_PORTAL_V1 exercise can name them (ADR-007 2a,
// INV-AUTHZ-045). This is local test authority, never product approval.
const IDENTITY_REQUIREMENT_IDS = [
  'BP-ACCOUNT-AGE-TRANSITION-001',
  'BP-ACCOUNT-CONTACT-001',
  'BP-ACCOUNT-MULTITENANT-001',
  'BP-ACCOUNT-STATUS-001',
  'BP-GUARDIAN-LINK-001',
  'BP-PAYER-LINK-001',
  'BP-PRINCIPAL-BIND-001',
  'BP-EMERGENCY-CONTACT-LINK-001',
  'BP-PICKUP-LINK-001',
  'BP-SPONSOR-LINK-001',
  'BP-INVITATION-ACCEPT-001',
  'BP-INVITATION-ISSUE-001',
];
const FIRST_SCHOOL_PORTAL_V1_FINANCE_REQUIREMENT_IDS = [
  'BP-FEE-ITEM-001',
  'BP-FEE-POLICY-DRAFT-001',
  'BP-FEE-POLICY-PUBLISH-001',
  'BP-INVOICE-ISSUE-001',
  'BP-PAYMENT-ALLOCATE-001',
  'BP-PAYMENT-REVERSAL-001',
  'BP-FIN-MANUAL-SETTLEMENT-001',
  'BP-FIN-CORRECTION-001',
  'BP-FIN-VIEW-001',
  'BP-STATEMENT-VIEW-001',
];
const REQUEST_PROFILES = Object.freeze({
  FIRST_SCHOOL_PORTAL_V1: Object.freeze([
    ...IDENTITY_REQUIREMENT_IDS,
    ...FIRST_SCHOOL_PORTAL_V1_FINANCE_REQUIREMENT_IDS,
  ]),
  // The first-school operation list, read from the role catalogue, so a regenerated
  // staging root keeps admitting what the running stack admits. The command is
  // LIST_A BP-GUARDIAN-LINK-001 BP-PAYER-LINK-001.
  // Staging only: this root is read by the staging loader alone, which refuses it in
  // a release-restricted runtime, and the APPLIES written below for every cell (the
  // finance rows with pending register cells included) is a staging-only behaviour.
  // BP-PAYER-LINK-001 is LIST_C_DISABLED on the identity register: naming it here is
  // no admission anywhere else (ledger BM-123).
  LIST_A: LIST_A_OPERATION_IDS,
});
const ACCEPTED_REQUIREMENT_IDS = new Set(Object.values(REQUEST_PROFILES).flat());
const GLOBAL_CRITERIA = Array.from({ length: 13 }, (_, i) => String(i + 1).padStart(3, '0'));
const FILES = ['signing-key.pem', 'verification-key.pem', 'boot-policy.json', 'profile-manifest.json'];

class Refusal extends Error {}
function refuse(message) {
  throw new Refusal(message);
}

function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${canonical(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}
function physicalPath(path) {
  if (existsSync(path)) return realpathSync.native(path);
  return join(physicalPath(dirname(path)), basename(path));
}
function repositoryRoot() {
  return realpathSync.native(execFileSync('git', ['rev-parse', '--show-toplevel'], {
    cwd: dirname(fileURLToPath(import.meta.url)), encoding: 'utf8',
  }).trim());
}
function outsideRepository(output) {
  const child = relative(repositoryRoot(), output);
  if (child === '' || (!child.startsWith(`..${process.platform === 'win32' ? '\\' : '/'}`) && child !== '..' && !isAbsolute(child))) {
    refuse('Refusing staging release root inside the git tree');
  }
}
function record(value, keys) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) refuse('Refusing a malformed staging release root');
  const actual = Object.keys(value);
  if (actual.length !== keys.length || !keys.every(key => actual.includes(key))) refuse('Refusing unexpected fields in the staging release root');
  return value;
}
function text(value) {
  if (typeof value !== 'string' || !value.length) refuse('Refusing a malformed staging release root');
  return value;
}
function base64(value) {
  const encoded = text(value);
  const bytes = Buffer.from(encoded, 'base64');
  if (bytes.toString('base64') !== encoded) refuse('Refusing a malformed staging release root');
  return bytes;
}
function parseJson(bytes) {
  try {
    const parsed = JSON.parse(bytes.toString('utf8'));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) refuse('Refusing an unparsable staging release root');
    return parsed;
  } catch (error) {
    if (error instanceof Refusal) throw error;
    refuse('Refusing an unparsable staging release root');
  }
}
function expandRequirements(tokens) {
  const expanded = [];
  for (const token of tokens) {
    if (Object.hasOwn(REQUEST_PROFILES, token)) expanded.push(...REQUEST_PROFILES[token]);
    else if (ACCEPTED_REQUIREMENT_IDS.has(token)) expanded.push(token);
    else refuse(`Refusing an unknown release requirement or profile: ${token}`);
  }
  return [...new Set(expanded)];
}

/** Re-reads a generated root and refuses any byte that no longer matches the pinned digest or signature. */
function verifyRoot(directory, expectedDigest) {
  const output = physicalPath(resolve(directory));
  outsideRepository(output);
  const policyPath = join(output, 'boot-policy.json');
  const manifestPath = join(output, 'profile-manifest.json');
  if (!existsSync(policyPath) || !existsSync(manifestPath)) refuse('Refusing a release root without a boot policy and manifest');
  const policyBytes = readFileSync(policyPath);
  if (
    typeof expectedDigest !== 'string' ||
    !/^[a-fA-F0-9]{64}$/.test(expectedDigest) ||
    createHash('sha256').update(policyBytes).digest('hex') !== expectedDigest.toLowerCase()
  ) refuse('Refusing a boot policy whose bytes do not match the pinned SHA-256');
  const policy = record(parseJson(policyBytes), ['schema', 'environment_id', 'keys']);
  if (policy.schema !== 'bp.boot-policy.staging.v1') refuse('Refusing an unknown staging boot policy schema');
  const environment = text(policy.environment_id);
  if (!Array.isArray(policy.keys) || !policy.keys.length) refuse('Refusing a boot policy without a key');
  const keys = new Map();
  for (const raw of policy.keys) {
    const key = record(raw, ['kid', 'alg', 'public_key_spki_b64']);
    const kid = text(key.kid);
    if (key.alg !== 'Ed25519' || keys.has(kid)) refuse('Refusing an untrusted staging signing key');
    const publicKey = createPublicKey({ key: base64(key.public_key_spki_b64), format: 'der', type: 'spki' });
    if (publicKey.asymmetricKeyType !== 'ed25519') refuse('Refusing an untrusted staging signing key');
    keys.set(kid, publicKey);
  }
  const manifest = record(parseJson(readFileSync(join(output, 'profile-manifest.json'))), ['payload', 'kid', 'signature_b64']);
  const signed = keys.get(text(manifest.kid));
  if (!signed || !verify(null, Buffer.from(canonical(manifest.payload)), signed, base64(manifest.signature_b64))) {
    refuse('Refusing a profile manifest whose signature does not verify');
  }
  const payload = record(manifest.payload, ['schema', 'profile_id', 'environment_id', 'admitted_requirements', 'cells', 'not_after']);
  if (payload.schema !== 'bp.profile-manifest.v1') refuse('Refusing an unknown staging profile manifest schema');
  if (text(payload.environment_id) !== environment) refuse('Refusing a profile manifest bound to another environment');
  text(payload.profile_id);
  const notAfter = Date.parse(text(payload.not_after));
  if (!Number.isFinite(notAfter) || notAfter <= Date.now()) refuse('Refusing an expired staging profile manifest');
  if (!Array.isArray(payload.admitted_requirements) || !payload.admitted_requirements.every(id => typeof id === 'string')) {
    refuse('Refusing a profile manifest without an admitted requirement list');
  }
  const unknown = payload.admitted_requirements.filter(id => !ACCEPTED_REQUIREMENT_IDS.has(id));
  if (unknown.length) refuse(`Refusing a profile manifest outside the release request catalogue: ${unknown.join(',')}`);
  const cells = record(payload.cells, [...new Set(payload.admitted_requirements)]);
  for (const row of Object.values(cells)) {
    const values = record(row, GLOBAL_CRITERIA);
    for (const value of Object.values(values)) if (value !== 'APPLIES' && value !== 'PENDING') refuse('Refusing an invalid cell override');
  }
  return { output, requirements: payload.admitted_requirements };
}

try {
  const argumentsList = process.argv.slice(2);
  if (argumentsList[0] === '--verify') {
    const [, directory, digest] = argumentsList;
    if (!directory || argumentsList.length !== 3) refuse('Refusing an incomplete verify request');
    const verified = verifyRoot(directory, digest);
    console.log(`staging release root verified: ${verified.output} admitted_requirements=${verified.requirements.length}`);
  } else {
    const [directory, environment, ...requested] = argumentsList;
    if (!directory || !environment) throw new Error('Output directory and environment identity are required');
    const requirements = expandRequirements(requested);
    const output = physicalPath(resolve(directory));
    outsideRepository(output);
    if (FILES.some(name => existsSync(join(output, name)))) refuse('Refusing to overwrite staging release root');
    if (existsSync(output)) {
      const info = statSync(output);
      if (!info.isDirectory() || readdirSync(output).length || (process.getuid && info.uid !== process.getuid())) {
        refuse('Refusing an existing non-empty or foreign output directory');
      }
      // Group/other access would let another local user replace the signing material (INV-AUTHZ-045).
      if ((info.mode & 0o077) !== 0) refuse('Refusing an output directory that is not private (mode 0700)');
    } else {
      mkdirSync(output, { recursive: true, mode: 0o700 });
    }
    const { privateKey, publicKey } = generateKeyPairSync('ed25519');
    const policy = {
      schema: 'bp.boot-policy.staging.v1', environment_id: environment,
      keys: [{ kid: 'staging-root', alg: 'Ed25519', public_key_spki_b64: publicKey.export({ format: 'der', type: 'spki' }).toString('base64') }],
    };
    const cells = Object.fromEntries(requirements.map(id => [id, Object.fromEntries(
      GLOBAL_CRITERIA.map(criterion => [criterion, 'APPLIES']),
    )]));
    const payload = { schema: 'bp.profile-manifest.v1', profile_id: 'local-staging', environment_id: environment, admitted_requirements: requirements, cells, not_after: new Date(Date.now() + 30 * 86_400_000).toISOString() };
    const manifest = { payload, kid: 'staging-root', signature_b64: sign(null, Buffer.from(canonical(payload)), privateKey).toString('base64') };
    const policyBytes = Buffer.from(JSON.stringify(policy));
    const contents = [privateKey.export({ format: 'pem', type: 'pkcs8' }), publicKey.export({ format: 'pem', type: 'spki' }), policyBytes, JSON.stringify(manifest)];
    FILES.forEach((name, index) => writeFileSync(join(output, name), contents[index], { mode: 0o600, flag: 'wx' }));
    FILES.forEach(name => console.log(join(output, name)));
    console.log(`RELEASE_BOOT_POLICY_SHA256=${createHash('sha256').update(policyBytes).digest('hex')}`);
  }
} catch (error) {
  // Only the explicit refusal is printed; filesystem/crypto details are private.
  console.error(error instanceof Refusal ? error.message : 'Staging release root generation failed');
  process.exitCode = 1;
}
