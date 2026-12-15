// PRACTICE STACK ONLY. Evidence that never satisfies RELEASE-AUTH-AC-012 (ADR-007 BR-16; TRUST-R2 item 4).
//
// Emits a production-FORMAT release root for a local Docker practice stack: a boot policy
// (v1 by default, v2 with --boot-policy v2) whose every key id, root and target is in the reserved `practice-`
// namespace, the root-signed boot-installation receipt, the signed artifact manifest over the shipped
// operation catalogue, the build-provenance file, the signed DISABLED-cohort profile manifest and its refused
// variants (unsigned, tampered by one byte, expired, wrong key), a boot receipt signed by a different
// throwaway root, a boot policy tampered by one byte, and the labelled SQL stand-in for the owner's profile
// admission and cohort acts (OPEN-8 is undecided; the stand-in is not an owner act).
//
// Keys: generated in this process, held only in memory, never written, never printed, gone at exit. The
// backend refuses this material unless the stack is explicitly marked as practice
// (backend/src/release-authority/practice-release-stack.helper.ts). The builder is practice-root-core.cjs;
// this file is the command line: arguments, the private output directory, the backend loader and the writer.
//
// Run it INSIDE the backend image so the verifier and TCB digests are measured over the exact compiled bytes
// the practice backend will run (see deploy/selfhost/practice/README.md):
//   node gen-practice-release-root.mjs --backend /app/dist --out /out --instance <id> \
//     --environment practice-<name> --tenant <uuid> --school <uuid> [--omit <catalogue id>]... \\
//     [--artifact-root /app/dist --response-proof-script <backend/scripts/pre-principal-response-proof.mjs>]
// With the last two flags the artifact's backend member is the measured tree of the built backend, the
// response proof for exactly that artifact is produced by that script, and the cohort-free PUBLICATION
// baseline (signed by the practice owner key) is written with its reviewed contract and the proof.
import { existsSync, mkdirSync, readdirSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const IDENT = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;
const require = createRequire(import.meta.url);
const { Refusal, refuse, buildPracticeRoot } = require('./practice-root-core.cjs');

function parseArgs(argv) {
  const out = { omit: [] };
  for (let i = 0; i < argv.length; i += 2) {
    const [flag, value] = [argv[i], argv[i + 1]];
    if (!flag?.startsWith('--') || value === undefined) refuse(`Refusing argument ${flag ?? ''}`);
    const name = flag.slice(2);
    if (name === 'omit') out.omit.push(value);
    else if (
      [
        'backend',
        'out',
        'instance',
        'environment',
        'tenant',
        'school',
        'version',
        'boot-policy',
        'profile-contract-set',
      ].includes(name)
    )
      out[name] = value;
    else if (name === 'artifact-root') out.artifactRoot = resolve(value);
    else if (name === 'response-proof-script') out.responseProofScript = resolve(value);
    else refuse(`Refusing unknown argument ${flag}`);
  }
  for (const name of ['backend', 'out', 'instance', 'environment', 'tenant', 'school'])
    if (!out[name]) refuse(`Refusing: --${name} is required`);
  if (!out.environment.startsWith('practice-') || !IDENT.test(out.environment))
    refuse('Refusing: --environment must be a practice-* identifier');
  if (!IDENT.test(out.instance)) refuse('Refusing: --instance must be an identifier');
  if (!UUID.test(out.tenant) || !UUID.test(out.school))
    refuse('Refusing: --tenant and --school must be uuids');
  out.version = Number(out.version ?? '1');
  if (!Number.isInteger(out.version) || out.version < 1)
    refuse('Refusing: --version must be a positive integer');
  if (out['boot-policy'] !== undefined && !['v2', 'v3'].includes(out['boot-policy']))
    refuse('Refusing: --boot-policy must be v2 or v3');
  return out;
}

/** Never inside a git work tree: nothing generated here may be committed. */
function privateOutput(path) {
  const output = resolve(path);
  // Checked from the nearest existing ancestor BEFORE anything is created, so a refusal leaves nothing behind.
  let existing = output;
  while (!existsSync(existing) && dirname(existing) !== existing) existing = dirname(existing);
  for (let dir = realpathSync.native(existing); ; dir = dirname(dir)) {
    if (existsSync(join(dir, '.git'))) refuse('Refusing a practice release root inside a git tree');
    if (dirname(dir) === dir) break;
  }
  if (existsSync(output)) {
    const info = statSync(output);
    if (!info.isDirectory() || readdirSync(output).length > 0)
      refuse('Refusing an existing non-empty output directory');
  } else mkdirSync(output, { recursive: true, mode: 0o700 });
  for (let dir = realpathSync.native(output); ; dir = dirname(dir)) {
    if (existsSync(join(dir, '.git'))) refuse('Refusing a practice release root inside a git tree');
    if (dirname(dir) === dir) break;
  }
  return realpathSync.native(output);
}

function loadBackend(root) {
  const require = createRequire(join(resolve(root), 'noop.js'));
  const ra = (name) => require(join(resolve(root), 'release-authority', name));
  return {
    canonical: ra('release-authority-canonical.helper'),
    manifest: ra('manifest-admission.helper'),
    verifier: ra('boot-policy-verifier.helper'),
    v2: ra('boot-policy-v2.helper'),
    v3: ra('boot-policy-v3.helper'),
    ownerReceipt: ra('owner-receipt.helper'),
    receipt: ra('boot-installation-receipt.helper'),
    probe: ra('production-boot-probe.helper'),
    identity: ra('build-artifact-identity.helper'),
    types: ra('release-authority.types'),
    baseline: ra('practice-baseline-manifest.helper'),
    entries: require(join(resolve(root), 'release-catalogue', 'release-catalogue.entries'))
      .RELEASE_CATALOGUE_ENTRIES,
    listA: require(join(resolve(root), 'auth', 'role-grants', 'first-school-role.catalogue'))
      .LIST_A_OPERATION_IDS,
  };
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const output = privateOutput(args.out);
  const built = buildPracticeRoot(args, loadBackend(args.backend), output);
  for (const [name, content] of Object.entries(built.files))
    writeFileSync(join(output, name), content, { mode: 0o444, flag: 'wx' });
  // Public facts only: no key, signature or signed byte is printed.
  for (const line of built.summary) console.log(line);
}

try {
  main();
} catch (error) {
  console.error(
    error instanceof Refusal ? error.message : 'Practice release root generation failed'
  );
  if (!(error instanceof Refusal) && process.env.PRACTICE_GEN_DEBUG === '1') console.error(error);
  process.exitCode = 1;
}
