import { generateKeyPairSync, createHash, sign } from 'node:crypto';
import { existsSync, realpathSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { resolve, relative, dirname, basename, join, isAbsolute } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

/**
 * Local staging exercise profiles. A profile expands to the rows the local
 * staging proofs drive; it is still an explicitly requested local override
 * (INV-AUTHZ-045), never production approval. Rows are identity-requirement
 * ids from backend/src/identity/identity-requirement-gate.ts.
 */
const STAGING_PROFILES = Object.freeze({
  'local-staging': Object.freeze([
    // OWNER-INVITE-001: issue and accept are what the invitation proof drives;
    // the proof reads the inviter's own server-authorized contexts (US-21.6,
    // GET /identity/contexts) to find the leaf school it invites into.
    'BP-ACCOUNT-MULTITENANT-001',
    'BP-INVITATION-ACCEPT-001',
    'BP-INVITATION-ISSUE-001',
  ]),
});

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
try {
  const [directory, environment, ...requirements] = process.argv.slice(2);
  if (!directory || !environment) throw new Error('Output directory and environment identity are required');
  const admittedRows = [];
  const explicitRows = [];
  for (const value of requirements) {
    if (value.startsWith('--profile=')) {
      const profile = STAGING_PROFILES[value.slice('--profile='.length)];
      if (!profile) throw new Error('Refusing an unknown staging release profile');
      admittedRows.push(...profile);
      continue;
    }
    explicitRows.push(value);
  }
  // Deduplicated, first-seen order: the manifest names each row once.
  const admitted = [...new Set([...admittedRows, ...explicitRows])];
  const root = realpathSync.native(execFileSync('git', ['rev-parse', '--show-toplevel'], {
    cwd: dirname(fileURLToPath(import.meta.url)), encoding: 'utf8',
  }).trim());
  const output = physicalPath(resolve(directory));
  const child = relative(root, output);
  if (child === '' || (!child.startsWith(`..${process.platform === 'win32' ? '\\' : '/'}`) && child !== '..' && !isAbsolute(child))) {
    throw new Error('Refusing staging release root inside the git tree');
  }
  const names = ['signing-key.pem', 'verification-key.pem', 'boot-policy.json', 'profile-manifest.json'];
  if (names.some(name => existsSync(join(output, name)))) throw new Error('Refusing to overwrite staging release root');
  if (existsSync(output)) {
    const info = statSync(output);
    if (!info.isDirectory() || readdirSync(output).length || (process.getuid && info.uid !== process.getuid())) {
      throw new Error('Refusing an existing non-empty or foreign output directory');
    }
    // Group/other access would let another local user replace the signing material (INV-AUTHZ-045).
    if ((info.mode & 0o077) !== 0) throw new Error('Refusing an output directory that is not private (mode 0700)');
  } else {
    mkdirSync(output, { recursive: true, mode: 0o700 });
  }
  const { privateKey, publicKey } = generateKeyPairSync('ed25519');
  const policy = {
    schema: 'bp.boot-policy.staging.v1', environment_id: environment,
    keys: [{ kid: 'staging-root', alg: 'Ed25519', public_key_spki_b64: publicKey.export({ format: 'der', type: 'spki' }).toString('base64') }],
  };
  const cells = Object.fromEntries(admitted.map(id => [id, Object.fromEntries(
    Array.from({ length: 13 }, (_, i) => [String(i + 1).padStart(3, '0'), 'APPLIES']),
  )]));
  const payload = { schema: 'bp.profile-manifest.v1', profile_id: 'local-staging', environment_id: environment, admitted_requirements: admitted, cells, not_after: new Date(Date.now() + 30 * 86_400_000).toISOString() };
  const manifest = { payload, kid: 'staging-root', signature_b64: sign(null, Buffer.from(canonical(payload)), privateKey).toString('base64') };
  const policyBytes = Buffer.from(JSON.stringify(policy));
  const contents = [privateKey.export({ format: 'pem', type: 'pkcs8' }), publicKey.export({ format: 'pem', type: 'spki' }), policyBytes, JSON.stringify(manifest)];
  names.forEach((name, index) => writeFileSync(join(output, name), contents[index], { mode: 0o600, flag: 'wx' }));
  names.forEach(name => console.log(join(output, name)));
  console.log(`RELEASE_BOOT_POLICY_SHA256=${createHash('sha256').update(policyBytes).digest('hex')}`);
} catch (error) {
  // Only the explicit refusal is printed; filesystem/crypto details are private.
  console.error(error instanceof Error && error.message.startsWith('Refusing') ? error.message : 'Staging release root generation failed');
  process.exitCode = 1;
}
