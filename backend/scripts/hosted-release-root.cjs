'use strict';
// INV-VERIFY-118: deterministic build/sign/ship boundary. Public inputs only.
const { createHash } = require('node:crypto');
const { readFileSync, readdirSync, lstatSync } = require('node:fs');
const { join, resolve } = require('node:path');

const digest = (bytes) =>
  `sha256:${createHash('sha256').update(bytes).digest('hex')}`;
const canonical = (v) =>
  JSON.stringify(v, (_key, value) =>
    value && typeof value === 'object' && !Array.isArray(value)
      ? Object.fromEntries(
          Object.keys(value)
            .sort()
            .map((k) => [k, value[k]]),
        )
      : value,
  );
function readJson(file) {
  return JSON.parse(readFileSync(file, 'utf8'));
}
function tree(root, prefix = '') {
  const out = {};
  for (const entry of readdirSync(join(root, prefix), {
    withFileTypes: true,
  })) {
    const name = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isSymbolicLink()) throw new Error('HOSTED_BUILD_SYMLINK');
    if (entry.isDirectory()) Object.assign(out, tree(root, name));
    else if (entry.isFile()) out[name] = digest(readFileSync(join(root, name)));
    else throw new Error('HOSTED_BUILD_SPECIAL_FILE');
  }
  if (Object.keys(out).length === 0) throw new Error('HOSTED_BUILD_EMPTY');
  return out;
}
function measureBuild(backend, allowlist) {
  // The signed directory and provenance document are deliberately NOT inputs.
  // No timestamp, absolute path, deployment id or signature can change this map.
  const files = Object.fromEntries(
    Object.entries(tree(join(backend, 'dist')))
      .filter(([name]) => /\.(js|json)$/.test(name))
      .map(([name, hash]) => [`dist/${name}`, hash]),
  );
  for (const name of [
    'api/index.js',
    'scripts/hosted-release-root.cjs',
    'package.json',
    'package-lock.json',
    'operation-catalogue.json',
  ])
    files[name] = digest(readFileSync(join(backend, name)));
  return {
    schema: 'brightpath.hosted-build-provenance.v1',
    files,
    allowlist_digest: digest(canonical(allowlist)),
  };
}
function buildAllowlist(backend) {
  const { RELEASE_CATALOGUE_ENTRIES: entries } = require(
    join(backend, 'dist/release-catalogue/release-catalogue.entries'),
  );
  const { LIST_A_OPERATION_IDS: requirements } = require(
    join(backend, 'dist/auth/role-grants/first-school-role.catalogue'),
  );
  const wanted = new Set(
    entries
      .filter(
        (e) =>
          requirements.includes(e.requirement_id) ||
          e.requirement_id === 'BP-RELEASE-TCB-001',
      )
      .map((e) => e.catalogue_operation_id),
  );
  for (const id of wanted) {
    const entry = entries.find((e) => e.catalogue_operation_id === id);
    for (const dependency of entry.dependencies) {
      if (!entries.some((e) => e.catalogue_operation_id === dependency))
        throw new Error(`HOSTED_DEPENDENCY_UNMAPPED:${dependency}`);
      wanted.add(dependency);
    }
  }
  if (
    !wanted.has('meta.health.liveness') ||
    !wanted.has('meta.health.readiness')
  )
    throw new Error('HOSTED_PROBES_MISSING');
  return [...wanted].sort();
}
function verifyBuild(backend, root) {
  const allowlist = readJson(join(root, 'build-allowlist.json'));
  if (canonical(allowlist) !== canonical(buildAllowlist(backend)))
    throw new Error('HOSTED_ALLOWLIST_MISMATCH');
  const provenance = readFileSync(join(root, 'build-provenance.json'), 'utf8');
  if (provenance !== canonical(measureBuild(backend, allowlist)))
    throw new Error('HOSTED_BUILD_DIGEST_MISMATCH');
  return { allowlist, provenance_digest: digest(provenance) };
}
function configureHostedReleaseRoot(
  env = process.env,
  backend = resolve(__dirname, '..'),
) {
  const root = join(backend, 'release-root');
  // Independent protected environment pins/root public key are NEVER populated
  // from the bundle. A policy/manifest may not authenticate its own trust root.
  const files = {
    BRIGHTPATH_PRODUCTION_BOOT_POLICY_FILE: 'boot-policy.json',
    BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_FILE: 'boot-receipt.json',
    BRIGHTPATH_PRODUCTION_BUILD_PROVENANCE_FILE: 'build-provenance.json',
    BRIGHTPATH_PRODUCTION_ARTIFACT_MANIFEST_FILE: 'artifact-manifest.json',
  };
  try {
    const checked = verifyBuild(backend, root);
    const value = JSON.stringify(checked.allowlist);
    if (
      env.RELEASE_BUILD_ALLOWLIST_JSON !== undefined &&
      canonical(JSON.parse(env.RELEASE_BUILD_ALLOWLIST_JSON)) !==
        canonical(checked.allowlist)
    )
      throw new Error('HOSTED_ALLOWLIST_ENV_MISMATCH');
    env.RELEASE_BUILD_ALLOWLIST_JSON = value;
    for (const [name, file] of Object.entries(files))
      env[name] = join(root, file);
    return [];
  } catch (error) {
    // Boot still exposes registered liveness/readiness and the registered 503.
    // A missing/broken shipping input can NEVER leave a partly configured root.
    delete env.BRIGHTPATH_PRODUCTION_BOOT_POLICY_FILE;
    delete env.BRIGHTPATH_PRODUCTION_BOOT_POLICY_DIGEST;
    // Keep only the measured build projection when the release root is absent.
    env.RELEASE_BUILD_ALLOWLIST_JSON = JSON.stringify(buildAllowlist(backend));
    return [
      error.code === 'ENOENT'
        ? 'HOSTED_RELEASE_ROOT_MISSING'
        : 'HOSTED_RELEASE_ROOT_INVALID',
    ];
  }
}
function protectedInputs(root) {
  for (const name of [
    'boot-policy.json',
    'boot-receipt.json',
    'artifact-manifest.json',
    'build-provenance.json',
    'build-allowlist.json',
  ]) {
    const file = join(root, name),
      stat = lstatSync(file);
    if (!stat.isFile() || stat.isSymbolicLink() || (stat.mode & 0o222) !== 0)
      throw new Error(`HOSTED_INPUT_NOT_READONLY:${name}`);
  }
}
module.exports = {
  digest,
  canonical,
  readJson,
  tree,
  measureBuild,
  buildAllowlist,
  verifyBuild,
  configureHostedReleaseRoot,
  protectedInputs,
};
