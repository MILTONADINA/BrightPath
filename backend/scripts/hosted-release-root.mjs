#!/usr/bin/env node
// Public build evidence producer/validator. This program NEVER signs or reads a private key.
import { chmodSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const require = createRequire(import.meta.url);
const shipping = require('./hosted-release-root.cjs');
const backend = resolve(new URL('../', import.meta.url).pathname);
const load = (name) => require(join(backend, 'dist/release-authority', name));
const save = (root, name, value) =>
  writeFileSync(
    join(root, name),
    typeof value === 'string' || Buffer.isBuffer(value)
      ? value
      : shipping.canonical(value),
    { mode: 0o444, flag: 'wx' },
  );

export function prepare(root, request) {
  const { canonicalJson, sha256Digest, signingPayload } = load(
    'release-authority-canonical.helper',
  );
  const probe = load('production-boot-probe.helper');
  const types = load('release-authority.types');
  const manifest = load('manifest-admission.helper');
  const verifier = load('boot-policy-verifier.helper');
  const receipt = load('boot-installation-receipt.helper');
  const catalogue = load('build-artifact-identity.helper').readBuildCatalogue(
    join(backend, 'operation-catalogue.json'),
  );
  if (!catalogue.ok) throw new Error(catalogue.findings.join(','));
  const measure = (modules) => {
    const digest = probe.measureModules(
      join(backend, 'dist/release-authority'),
      modules,
    );
    if (!digest) throw new Error('HOSTED_TCB_UNMEASURED');
    return digest;
  };
  const allowlist = shipping.buildAllowlist(backend);
  const provenance = shipping.canonical(
    shipping.measureBuild(backend, allowlist),
  );
  const provenanceDigest = sha256Digest(provenance);
  const policy = {
    schema: verifier.BOOT_POLICY_SCHEMA,
    policy_version: request.policy_version,
    verifier_digest: measure(probe.TCB_MODULES.MANIFEST_VERIFIER),
    manifest_schema_digests: {
      artifact: manifest.ARTIFACT_MANIFEST_SCHEMA_DIGEST,
      profile: manifest.PROFILE_MANIFEST_SCHEMA_DIGEST,
    },
    keys: request.keys,
    quorum: request.quorum,
    key_registry_root: request.key_registry_root,
    recovery_root: request.recovery_root,
    deployment_targets: [request.target],
    max_clock_skew_ms: request.max_clock_skew_ms,
    tcb_components: types.RELEASE_AUTHORITY_TCB.map((component) => ({
      component,
      digest: measure(probe.TCB_MODULES[component]),
    })),
    control_plane_operations: [
      ...types.RELEASE_AUTHORITY_CONTROL_PLANE_OPERATIONS,
    ],
  };
  const policyBytes = canonicalJson(policy),
    policyDigest = sha256Digest(policyBytes);
  const receiptBody = {
    schema: receipt.BOOT_INSTALLATION_RECEIPT_SCHEMA,
    boot_policy_digest: policyDigest,
    verifier_digest: policy.verifier_digest,
    build_provenance_digest: provenanceDigest,
    target_key: types.deploymentTargetKey(request.target),
    root_key_id: request.recovery_root,
    owner_ref: request.owner_ref,
    issued_at: request.issued_at,
    anti_rollback_version: request.policy_version,
    idempotency_key: request.idempotency_key,
  };
  const artifactBody = {
    schema: manifest.ARTIFACT_MANIFEST_SCHEMA,
    artifact_manifest_id: request.artifact_manifest_id,
    target: request.target,
    catalogue_digest: catalogue.catalogue.digest,
    members: [
      {
        kind: 'backend',
        digest: sha256Digest(canonicalJson(JSON.parse(provenance).files)),
      },
    ],
    client_contracts: request.client_contracts,
    provenance_digest: provenanceDigest,
  };
  mkdirSync(root, { recursive: true });
  save(root, 'build-allowlist.json', allowlist);
  save(root, 'build-provenance.json', provenance);
  save(root, 'boot-policy.json', policyBytes);
  for (const [name, body] of [
    ['boot-receipt', receiptBody],
    ['artifact-manifest', artifactBody],
  ]) {
    save(root, `${name}.body.json`, body);
    save(root, `${name}.payload`, signingPayload(body.schema, body));
  }
  console.log(`HOSTED_RELEASE_PREPARED provenance_digest=${provenanceDigest}`);
  // Schedules are not implicitly admitted by a hosting cron entry.
  const { RELEASE_CATALOGUE_ENTRIES: entries } = require(
    join(backend, 'dist/release-catalogue/release-catalogue.entries'),
  );
  for (const cron of shipping.readJson(join(backend, 'cron-schedule.json'))
    .crons) {
    if (!entries.some((e) => e.binding === `GET ${cron.path}`))
      console.log(`OPEN_HOSTED_CRON_UNMAPPED GET ${cron.path}`);
  }
}

export async function verify(root, env, backendRoot = backend) {
  const loadBuilt = (name) =>
    require(join(backendRoot, 'dist/release-authority', name));
  shipping.verifyBuild(backendRoot, root);
  for (const name of [
    'boot-policy.json',
    'boot-receipt.json',
    'artifact-manifest.json',
    'build-provenance.json',
    'build-allowlist.json',
  ])
    chmodSync(join(root, name), 0o444);
  shipping.protectedInputs(root);
  const configured = {
    ...env,
    BRIGHTPATH_PRODUCTION_BOOT_POLICY_FILE: join(root, 'boot-policy.json'),
    BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_FILE: join(root, 'boot-receipt.json'),
    BRIGHTPATH_PRODUCTION_BUILD_PROVENANCE_FILE: join(
      root,
      'build-provenance.json',
    ),
    BRIGHTPATH_PRODUCTION_ARTIFACT_MANIFEST_FILE: join(
      root,
      'artifact-manifest.json',
    ),
  };
  const probe = await loadBuilt(
    'production-boot-probe.helper',
  ).createProductionBootProbe(configured, {
    $queryRaw: async () => [{ now: new Date() }],
  });
  const result = loadBuilt(
    'production-boot-policy.loader',
  ).inspectProductionBoot(configured, probe);
  if (
    result.findings.length !== 1 ||
    result.findings[0] !== 'BOOT_RECEIPT_INSTALLATION_UNRECORDED'
  )
    throw new Error(result.findings.join(','));
  const policy = shipping.readJson(join(root, 'boot-policy.json'));
  const observed = probe.observe();
  observed.target = loadBuilt(
    'release-authority-gate.helper',
  ).deploymentTargetFromEnvironment(configured);
  const identity = probe.buildIdentity(policy, observed);
  if (!identity.ok) throw new Error(identity.findings.join(','));
  console.log(
    'HOSTED_RELEASE_VERIFIED signatures_and_build_match=true activation=false',
  );
}

export async function main(argv = process.argv.slice(2)) {
  const [command, path, extra, keyId] = argv;
  if (command === 'prepare' && argv.length === 3)
    return prepare(resolve(path), shipping.readJson(resolve(extra)));
  if (command === 'verify' && argv.length === 2)
    return verify(resolve(path), process.env);
  if (command === 'show' && argv.length === 2) {
    const bytes = readFileSync(resolve(path));
    console.log(bytes.toString('utf8'));
    console.log(`PUBLIC_SIGNING_PAYLOAD_DIGEST=${shipping.digest(bytes)}`);
    return;
  }
  if (command === 'envelope' && argv.length === 4) {
    const body = shipping.readJson(resolve(path));
    const signature = readFileSync(resolve(extra)).toString('base64');
    const bytes = {
      body,
      signatures: [{ key_id: keyId, algorithm: 'ed25519', signature }],
    };
    const output = resolve(path).replace(/\.body\.json$/, '.json');
    if (output === resolve(path)) throw new Error('HOSTED_BODY_NAME_INVALID');
    writeFileSync(output, shipping.canonical(bytes), {
      flag: 'wx',
      mode: 0o444,
    });
    console.log(`HOSTED_ENVELOPE_ASSEMBLED ${output}`);
    return;
  }
  throw new Error(
    'usage: hosted-release-root prepare OUT PUBLIC_REQUEST | verify ROOT | show PAYLOAD | envelope BODY SIGNATURE KEY_ID',
  );
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  try {
    await main();
  } catch (error) {
    console.error(`HOSTED_RELEASE_REFUSED ${error.message}`);
    process.exitCode = 1;
  }
}
