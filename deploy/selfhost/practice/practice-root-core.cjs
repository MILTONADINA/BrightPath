'use strict';
// PRACTICE STACK ONLY. Evidence that never satisfies RELEASE-AUTH-AC-012 (ADR-007 BR-16; TRUST-R2 item 4).
//
// The practice release root builder behind gen-practice-release-root.mjs: boot policy, root-signed boot
// receipt, signed artifact manifest, build provenance, the signed DISABLED-cohort profile manifest and its
// refused variants, and the labelled SQL stand-in. It touches no disk: it returns the files, and the CLI
// writes them. Throwaway keys are generated in this process and held only in memory. The CLI never writes
// or prints them; an in-process caller (a test) receives them in `keys` and signs with them.
//
// Plain CommonJS so jest (CommonJS) and the ESM CLI both load it; the backend modules are passed in (`b`).
const { createHash, generateKeyPairSync, randomBytes, sign } = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { mkdtempSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join, resolve } = require('node:path');
const { pathToFileURL } = require('node:url');

// A lookup step-up binds the intent id itself as its idempotency key, and the
// server accepts only sha256:<64 hex> keys (prerequisiteBinding), so every
// intent id the driver reads back must already have that shape.
const readableIntent = (label) => `sha256:${createHash('sha256').update(label).digest('hex')}`;

const STANDIN_LABEL =
  'PRACTICE STAND-IN for the owner profile-admission and cohort acts (OPEN-8 undecided). ' +
  'Not an owner receipt, not an approval; never satisfies RELEASE-AUTH-AC-012.';
/** Boot/meta entries the run needs besides the list A rows: the two probes and the BFF session rows 5, 7, 8, 9. */
const TCB_ALLOWED = [
  'meta.health.liveness',
  'meta.health.readiness',
  'auth.bff.web_session_login',
  'auth.bff.web_session_status',
  'auth.bff.web_session_refresh',
  'auth.bff.web_session_logout',
];
const STREAM_BOUND = { max_bytes: 1_048_576, chunk_bytes: 65_536 };

class Refusal extends Error {}
const refuse = (message) => {
  throw new Refusal(message);
};

function signer(label) {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519');
  return {
    key_id: `practice-${label}-${randomBytes(4).toString('hex')}`,
    privateKey,
    public_key: publicKey.export({ format: 'der', type: 'spki' }).toString('base64'),
  };
}

function envelope(b, body, signers) {
  const payload = b.canonical.signingPayload(body.schema, body);
  return JSON.stringify({
    body,
    signatures: signers.map((s) => ({
      key_id: s.key_id,
      algorithm: 'ed25519',
      signature: sign(null, payload, s.privateKey).toString('base64'),
    })),
  });
}

/**
 * ADR-007 T5: the pre-principal response proof of the BUILT artifact, produced by
 * scripts/pre-principal-response-proof.mjs exactly as its own command line is used:
 * `<script> <built backend> <artifact body json>`. The backend member digest of the
 * artifact is that script's own measurement of the same tree.
 */
function backendTreeDigest(script, root) {
  const code = `import { artifactTree } from ${JSON.stringify(pathToFileURL(script).href)};
console.log(artifactTree(process.argv[1]));`;
  const run = spawnSync(process.execPath, ['--input-type=module', '-e', code, resolve(root)], {
    encoding: 'utf8',
    timeout: 60_000,
  });
  if (run.status !== 0) refuse('Refusing: the built backend could not be measured');
  return run.stdout.trim();
}

function cleanupResponseProof(dir, originalError) {
  try {
    // This private mkdtemp root is owned only by this response proof.
    rmSync(dir, { recursive: true, force: true });
  } catch (error) {
    throw new Error(`Response proof cleanup failed: ${error.message}`, {
      cause: originalError ?? error,
    });
  }
}

function responseProof(script, root, artifactBody) {
  const dir = mkdtempSync(join(tmpdir(), 'bp-practice-proof-'));
  const file = join(dir, 'artifact-body.json');
  let originalError;
  try {
    writeFileSync(file, JSON.stringify(artifactBody), { mode: 0o600 });
    const run = spawnSync(process.execPath, [script, resolve(root), file], {
      encoding: 'utf8',
      timeout: 120_000,
    });
    if (run.status !== 0)
      refuse(`Refusing: no response proof for this artifact: ${run.stderr.trim()}`);
    return JSON.parse(run.stdout);
  } catch (error) {
    originalError = error;
    throw error;
  } finally {
    cleanupResponseProof(dir, originalError);
  }
}

/**
 * Only list A rows plus the named boot/meta rows, closed over dependencies (refuses anything else).
 * A catalogue entry marked `deny_only` is withheld from every release (CTO ruling 2026-12-18), so
 * it is never chosen, whatever its requirement row: profile admission would refuse it.
 */
function allowlist(b, omit) {
  const listA = new Set(b.listA);
  const chosen = b.entries.filter(
    (e) =>
      e.deny_only !== true &&
      (listA.has(e.requirement_id) || TCB_ALLOWED.includes(e.catalogue_operation_id))
  );
  const ids = new Set(chosen.map((e) => e.catalogue_operation_id));
  for (const e of chosen)
    for (const dep of e.dependencies)
      if (!ids.has(dep)) refuse(`Refusing: ${e.catalogue_operation_id} needs ${dep}`);
  for (const id of omit)
    if (!ids.has(id)) refuse(`Refusing --omit ${id}: not an allowlisted operation`);
  const enabled = chosen.filter(
    (e) =>
      !omit.includes(e.catalogue_operation_id) &&
      !e.catalogue_operation_id.startsWith('meta.health.')
  );
  for (const e of enabled)
    for (const dep of e.dependencies)
      if (omit.includes(dep))
        refuse(`Refusing --omit ${dep}: ${e.catalogue_operation_id} needs it`);
  return { allow: chosen, enabled };
}

function sqlText(value) {
  return `'${String(value).replaceAll("'", "''")}'`;
}

function standinHeader(target) {
  return [
    `-- ${STANDIN_LABEL}`,
    `-- Practice target ${target} only. Apply with psql -v ON_ERROR_STOP=1 to the practice stack database.`,
  ].join('\n');
}

/** One audited fence step per transaction, as the control-plane triggers require. */
function standinSql(c) {
  const t = sqlText(c.target);
  const label = sqlText(c.label);
  const step = (body) => `BEGIN;\n${body}\nCOMMIT;\n`;
  const audit = (manifest, action, from, to, generationSql, receipt) =>
    `INSERT INTO public.release_authority_audit (target_key, manifest_digest, action, from_state, to_state, intent_id, idempotency_key, request_id, effect_id, generation, actor_ref, request_digest, owner_receipt_digest)
 VALUES (${t}, ${sqlText(manifest)}, '${action}', ${from === null ? 'NULL' : `'${from}'`}, '${to}', 'practice-' || gen_random_uuid()::text, 'practice-' || gen_random_uuid()::text, 'practice-standin', gen_random_uuid(), ${generationSql}, 'practice-standin-not-owner', ${sqlText(c.labelDigest)}, ${receipt ? sqlText(c.labelDigest) : 'NULL'}) RETURNING id`;
  const parts = [];
  if (c.artifact) {
    parts.push(
      step(`INSERT INTO public.release_authority_fences (target_key, generation, last_transition_at) VALUES (${t}, 0, now()) ON CONFLICT (target_key) DO NOTHING;
INSERT INTO public.release_authority_manifests (manifest_digest, kind, target_key, manifest_bytes, receipt, receipt_digest, policy_digest)
 VALUES (${sqlText(c.artifact.digest)}, 'ARTIFACT', ${t}, ${sqlText(c.artifact.bytes)}, jsonb_build_object('practice_standin', ${label}), ${sqlText(c.artifact.receiptDigest)}, ${sqlText(c.policyDigest)});
${audit(c.artifact.digest, 'ADMIT_ARTIFACT', null, 'ADMITTED', `(SELECT generation FROM public.release_authority_fences WHERE target_key = ${t})`, false)};`)
    );
  }
  if (c.disable) {
    parts.push(
      step(`UPDATE public.release_authority_fences SET generation = generation + 1, last_transition_at = now() WHERE target_key = ${t};
WITH a AS (${audit(c.disable, 'TRANSITION', 'STAGED', 'DISABLED', `(SELECT generation FROM public.release_authority_fences WHERE target_key = ${t})`, false)})
UPDATE public.release_authority_activations SET state = 'DISABLED', row_version = row_version + 1, last_audit_id = (SELECT id FROM a), updated_at = now()
 WHERE manifest_digest = ${sqlText(c.disable)} AND state = 'STAGED';`)
    );
  }
  const p = c.profile;
  parts.push(
    step(`INSERT INTO public.release_authority_manifests (manifest_digest, kind, target_key, artifact_manifest_digest, sequence, cohort_id, cohort_revision, effective_from, effective_to, enabled_operations, manifest_bytes, receipt, receipt_digest, policy_digest)
 VALUES (${sqlText(p.digest)}, 'PROFILE', ${t}, ${sqlText(c.artifactDigest)}, ${p.sequence}, ${sqlText(c.cohort.cohort_id)}, ${c.cohort.revision}, now() - interval '1 day', now() + interval '30 days',
 ARRAY[${p.enabled.map(sqlText).join(', ')}]::text[], ${sqlText(p.bytes)}, jsonb_build_object('practice_standin', ${label}, 'variant', ${sqlText(p.variant)}), ${sqlText(p.receiptDigest)}, ${sqlText(c.policyDigest)});
WITH a AS (${audit(p.digest, 'ADMIT', null, 'DISABLED', `(SELECT generation FROM public.release_authority_fences WHERE target_key = ${t})`, false)})
INSERT INTO public.release_authority_activations (manifest_digest, target_key, cohort_id, state, row_version, last_audit_id)
 SELECT ${sqlText(p.digest)}, ${t}, ${sqlText(c.cohort.cohort_id)}, 'DISABLED', 1, id FROM a;`)
  );
  // ADR-007 T3/T5: no owner-receipted ENABLED baseline exists on this
  // practice target. Admission evidence stays DISABLED; no cohort is staged.
  if (c.artifact) {
    parts.push(
      step(`UPDATE public.release_authority_fences SET generation = generation + 1, last_transition_at = now() WHERE target_key = ${t};
INSERT INTO public.release_authority_cohort_assignments (target_key, tenant_id, school_id, cohort_id, revision, generation, effective_from, effective_to)
 SELECT ${t}, ${sqlText(c.tenant)}::uuid, ${sqlText(c.school)}::uuid, ${sqlText(c.cohort.cohort_id)}, ${c.cohort.revision}, generation, now() - interval '1 day', now() + interval '30 days'
 FROM public.release_authority_fences WHERE target_key = ${t};`)
    );
  }
  return `${standinHeader(c.target)}\n${parts.join('')}`;
}

/** Flip one byte inside the signature text so the bytes no longer verify (still parseable JSON). */
function tamperOneByte(text) {
  const at = text.lastIndexOf('"signature":"') + '"signature":"'.length + 4;
  const ch = text[at] === 'A' ? 'B' : 'A';
  return text.slice(0, at) + ch + text.slice(at + 1);
}

function buildPracticeRoot(args, b, output) {
  const digest = b.canonical.sha256Digest;
  const catalogueRead = b.identity.readBuildCatalogue(b.probe.BUILD_CATALOGUE_PATH);
  if (!catalogueRead.ok) refuse(`Refusing: build catalogue ${catalogueRead.findings.join(',')}`);
  const moduleDir = join(resolve(args.backend), 'release-authority');
  const measure = (mods) =>
    b.probe.measureModules(moduleDir, mods) ?? refuse('Refusing: a TCB module is missing');
  const target = { kind: 'SELF_HOSTED', instance_id: args.instance, environment: args.environment };
  const targetKey = b.types.deploymentTargetKey(target);
  const owner = signer('owner');
  const root = signer('root');
  const otherRoot = signer('other-root');
  const policy = {
    schema: b.verifier.BOOT_POLICY_SCHEMA,
    policy_version: args.version,
    verifier_digest: measure(b.probe.TCB_MODULES.MANIFEST_VERIFIER),
    manifest_schema_digests: {
      artifact: b.manifest.ARTIFACT_MANIFEST_SCHEMA_DIGEST,
      profile: b.manifest.PROFILE_MANIFEST_SCHEMA_DIGEST,
    },
    keys: [
      {
        key_id: owner.key_id,
        algorithm: 'ed25519',
        public_key: owner.public_key,
        roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER', 'OWNER_APPROVER'],
        revoked: false,
      },
      {
        key_id: root.key_id,
        algorithm: 'ed25519',
        public_key: root.public_key,
        // ADR-007 D-CP-4: a WIDEN owner receipt needs the root class AND the
        // role the widening quorum names; the online owner key above never
        // holds RECOVERY_ROOT.
        roles: ['RECOVERY_ROOT', 'OWNER_APPROVER'],
        revoked: false,
      },
    ],
    quorum: {
      ADMIT_ARTIFACT: { role: 'ARTIFACT_SIGNER', threshold: 1 },
      ADMIT_PROFILE: { role: 'PROFILE_SIGNER', threshold: 1 },
      APPROVE_WIDENING: { role: 'OWNER_APPROVER', threshold: 1 },
    },
    key_registry_root: 'practice-key-registry-root',
    recovery_root: root.key_id,
    deployment_targets: [target],
    max_clock_skew_ms: 5000,
    tcb_components: b.types.RELEASE_AUTHORITY_TCB.map((component) => ({
      component,
      digest: measure(b.probe.TCB_MODULES[component]),
    })),
    control_plane_operations: [...b.types.RELEASE_AUTHORITY_CONTROL_PLANE_OPERATIONS],
  };
  let policyBytes = JSON.stringify(policy);
  let policyDigest = digest(policyBytes);
  const provenance = `practice build provenance for ${targetKey}; throwaway, never a release receipt\n`;
  const provenanceDigest = digest(provenance);
  const receiptBody = () => ({
    schema: b.receipt.BOOT_INSTALLATION_RECEIPT_SCHEMA,
    boot_policy_digest: policyDigest,
    verifier_digest: policy.verifier_digest,
    build_provenance_digest: provenanceDigest,
    target_key: targetKey,
    root_key_id: root.key_id,
    owner_ref: 'practice-owner-ref-not-a-person',
    issued_at: new Date(Date.now() - 60_000).toISOString(),
    anti_rollback_version: args.version,
    idempotency_key: `practice-boot-install-${randomBytes(6).toString('hex')}`,
  });
  let receipt = envelope(b, receiptBody(), [root]);
  // Signed by a different throwaway root that claims the installed root's key id.
  let wrongRootReceipt = envelope(b, receiptBody(), [{ ...otherRoot, key_id: root.key_id }]);
  const proving = Boolean(args.artifactRoot && args.responseProofScript);
  if (Boolean(args.artifactRoot) !== Boolean(args.responseProofScript))
    refuse('Refusing: --artifact-root and --response-proof-script go together');
  const backendDigest = proving
    ? backendTreeDigest(args.responseProofScript, args.artifactRoot)
    : catalogueRead.catalogue.digest;
  const artifactBody = {
    schema: b.manifest.ARTIFACT_MANIFEST_SCHEMA,
    artifact_manifest_id: `practice-artifact-${randomBytes(4).toString('hex')}`,
    target,
    catalogue_digest: catalogueRead.catalogue.digest,
    members: [{ kind: 'backend', digest: backendDigest }],
    client_contracts: ['portal@practice'],
    provenance_digest: provenanceDigest,
  };
  const artifactBytes = envelope(b, artifactBody, [owner]);
  const artifactDigest = b.manifest.manifestDigest(artifactBody);
  const publicationMode = args['profile-contract-set'] === 'publication-school';
  if (args['profile-contract-set'] !== undefined && !publicationMode)
    refuse('Refusing: --profile-contract-set must be publication-school');
  if (publicationMode && !['v2', 'v3', 'v4'].includes(args['boot-policy']))
    refuse('Refusing: publication-school requires boot-policy v2, v3 or v4');
  let { allow, enabled } = allowlist(b, args.omit);
  const publicationRequirements = [
    'auth.bff.web_session_login', 'auth.bff.web_session_refresh', 'auth.bff.web_session_logout',
    'identity.platform_administrator.invitation_issue', 'auth.bff.setup_complete',
    // Operator step-up is a v4 bound prerequisite, never a PUBLICATION operation.
  ];
  let publicationRows = [];
  if (publicationMode) {
    publicationRows = publicationRequirements.map(id =>
      b.entries.find(e => e.catalogue_operation_id === id) ?? refuse(`Refusing: missing publication operation ${id}`));
    // Containment only: no recovery or principal-bind widening.
    const forbidden = ['auth.bff.recovery_start', 'auth.bff.recovery_complete', 'identity.principal.bind'];
    enabled = enabled.filter(e => !forbidden.includes(e.catalogue_operation_id) &&
      (!publicationRows.some(p => p.catalogue_operation_id === e.catalogue_operation_id)));
    enabled.push(...publicationRows);
    // A school principal's step-up (D14): the MFA challenge and verify that precede
    // the elevation. The control-plane prerequisite path admits them only for a
    // platform operator, so the SCHOOL cohort must name all three.
    const schoolStepUp = ['auth.bff.web_session_mfa_challenge', 'auth.bff.web_session_mfa_verify',
      'auth.bff.web_session_elevate'].map(id => b.entries.find(e => e.catalogue_operation_id === id)
      ?? refuse(`Refusing: missing school step-up operation ${id}`));
    for (const row of schoolStepUp)
      if (!enabled.some(e => e.catalogue_operation_id === row.catalogue_operation_id)) enabled.push(row);
    allow = [...new Map([...allow, ...publicationRows, ...schoolStepUp].map(e => [e.catalogue_operation_id, e])).values()];
  }
  const enabledIds = enabled.map((e) => `backend:${e.binding}`);
  const cohort = { cohort_id: `practice-cohort-${args.instance}`, revision: 1 };
  const now = Date.now();
  const window = (from, to) => ({
    effective_from: new Date(from).toISOString(),
    effective_to: new Date(to).toISOString(),
  });
  const evidence = digest('practice: no release evidence; a stand-in binding only');
  const profileBody = (sequence, interval) => ({
    schema: b.manifest.PROFILE_MANIFEST_SCHEMA,
    profile_manifest_id: `practice-profile-${sequence}`,
    artifact_manifest_digest: artifactDigest,
    predecessor_digest: null,
    sequence,
    ...interval,
    target,
    cohort,
    enabled_operations: enabledIds,
    stream_bounds: Object.fromEntries(enabledIds.map((id) => [id, { ...STREAM_BOUND }])),
    dependencies: {},
    evidence_digests: [evidence],
    evidence_bindings: enabled.map((e) => ({
      catalogue_operation_id: `backend:${e.binding}`,
      requirement_id: e.requirement_id,
      acceptance_id: e.acceptance_ids[0] ?? e.requirement_id,
      evidence_digest: evidence,
    })),
    compatibility: {
      versions: {
        portal: ['practice'],
        pwa: ['practice'],
        native: ['practice'],
        api: ['practice'],
        sdk: ['practice'],
        database: ['practice'],
        manifest: ['practice'],
      },
      ...interval,
      coexistence_evidence_digest: evidence,
    },
    scope: { kind: 'SCHOOL', tenant_id: args.tenant, leaf_school_id: args.school },
    surface_channel: { surface: 'PORTAL', channel: 'web-production' },
    abort_signals: ['error_rate_5xx'],
    credential_channels: Object.fromEntries(enabledIds.map((id) => [id, ['BFF_SESSION']])),
    policy_limits: { max_response_bytes: STREAM_BOUND.max_bytes },
    recovery_id: `practice-recovery-${args.instance}`,
  });
  const valid = window(now - 86_400_000, now + 30 * 86_400_000);
  const base = args.version * 10;
  const variants = publicationMode ? { good: { body: profileBody(base + 1, valid), bytes: '' } } : {
    good: (() => {
      const body = profileBody(base + 1, valid);
      return { body, bytes: envelope(b, body, [owner]) };
    })(),
    unsigned: (() => {
      const body = profileBody(base + 2, valid);
      return { body, bytes: JSON.stringify({ body, signatures: [] }) };
    })(),
    tampered: (() => {
      const body = profileBody(base + 3, valid);
      return { body, bytes: tamperOneByte(envelope(b, body, [owner])) };
    })(),
    expired: (() => {
      const body = profileBody(base + 4, window(now - 30 * 86_400_000, now - 86_400_000));
      return { body, bytes: envelope(b, body, [owner]) };
    })(),
    'wrong-key': (() => {
      const stranger = signer('stranger');
      const body = profileBody(base + 5, valid);
      return { body, bytes: envelope(b, body, [{ ...stranger, key_id: owner.key_id }]) };
    })(),
  };
  const baseline = proving
    ? (() => {
        const proof = responseProof(args.responseProofScript, args.artifactRoot, artifactBody);
        const input = {
          target,
          artifact_manifest_digest: artifactDigest,
          catalogue_digest: catalogueRead.catalogue.digest,
          catalogue_ids: catalogueRead.catalogue.ids,
          proof,
          sequence: base,
          effective_from: valid.effective_from,
          effective_to: valid.effective_to,
        };
        const body = b.baseline.practiceBaselineBody(input);
        return {
          proof,
          body,
          contract: b.baseline.practiceBaselineContract(input),
          bytes: envelope(b, body, [owner]),
        };
      })()
    : null;
  const runtimeFiles = {};
  let schoolTemplate;
  if (['v2', 'v3', 'v4'].includes(args['boot-policy'])) {
    if (!baseline) refuse('Refusing: v2 needs the exact-artifact response proof');
    const body = variants.good.body;
    body.predecessor_digest = b.manifest.manifestDigest(baseline.body);
    // Keep the practice signers alive through payload generation, but NEVER
    // persist private material. These signatures carry practice authority only.
    const profileContract = {
      artifact_manifest_digest: artifactDigest,
      catalogue_digest: catalogueRead.catalogue.digest,
      scope: body.scope,
      surface_channel: body.surface_channel,
      operation_scope_kinds: Object.fromEntries(
        body.enabled_operations.map((op) => [
          op,
          baseline.body.enabled_operations.includes(op) ? 'PUBLICATION' : 'SCHOOL',
        ])
      ),
      operation_dependencies: baseline.contract.operation_dependencies,
      credential_channels: body.credential_channels,
      policy_limits: body.policy_limits,
      bindings: body.evidence_bindings,
      compatibility: body.compatibility,
      evidence: { [evidence]: valid, ...baseline.contract.evidence },
      pre_principal_response_proof: baseline.proof,
    };
    // The complete cohort includes the baseline's reviewed response bindings.
    body.evidence_bindings = body.evidence_bindings
      .filter(
        (binding) => !baseline.body.enabled_operations.includes(binding.catalogue_operation_id)
      )
      .concat(baseline.body.evidence_bindings);
    body.evidence_digests = [
      ...new Set(body.evidence_bindings.map((binding) => binding.evidence_digest)),
    ];
    profileContract.bindings = body.evidence_bindings;
    let installedContract = profileContract;
    if (publicationMode) {
      const publicationIds = publicationRows.map(e => `backend:${e.binding}`);
      const publication = {
        ...body,
        profile_manifest_id: `practice-publication-${args.instance}`,
        scope: baseline.body.scope,
        cohort: null,
        sequence: base + 1,
        predecessor_digest: b.manifest.manifestDigest(baseline.body),
        enabled_operations: publicationIds,
        stream_bounds: Object.fromEntries(publicationIds.map(op => [op, { ...STREAM_BOUND }])),
        credential_channels: Object.fromEntries(publicationIds.map(op => [op, body.credential_channels[op]])),
        evidence_bindings: body.evidence_bindings.filter(binding => publicationIds.includes(binding.catalogue_operation_id)),
      };
      publication.evidence_digests = [...new Set([
        publication.compatibility.coexistence_evidence_digest,
        ...publication.evidence_bindings.map(binding => binding.evidence_digest),
      ])];
      body.sequence = base + 2;
      body.predecessor_digest = b.manifest.manifestDigest(publication);
      profileContract.operation_scope_kinds = {
        ...profileContract.operation_scope_kinds,
        ...Object.fromEntries(publicationIds.map(op => [op, 'PUBLICATION'])),
      };
      const publicationContract = {
        ...profileContract,
        scope: publication.scope,
        bindings: publication.evidence_bindings,
        credential_channels: publication.credential_channels,
      };
      installedContract = {
        schema: 'brightpath.profile-admission-contract-set.v1',
        contracts: [publicationContract, { ...profileContract, scope: { kind: 'SCHOOL' } }],
      };
      runtimeFiles['publication-profile.body.json'] = JSON.stringify(publication);
      runtimeFiles['publication-profile.payload'] = b.canonical.signingPayload(publication.schema, publication).toString('utf8');
      runtimeFiles['publication-profile.signed.json'] = envelope(b, publication, [owner]);
      for (const [from, to, act] of [['DISABLED', 'STAGED', 'stage'], ['STAGED', 'ENABLED', 'enable']]) {
        const widening = {
          schema: b.ownerReceipt.OWNER_RECEIPT_SCHEMA, action: 'WIDEN', target_key: targetKey,
          manifest_digest: b.manifest.manifestDigest(publication), from_state: from, to_state: to,
          intent_id: readableIntent(`practice-publication-${act}-${args.instance}`), issued_at: valid.effective_from, expires_at: valid.effective_to,
        };
        runtimeFiles[`publication-widen-${act}.signed.json`] = envelope(b, widening, [root]);
      }
    }
    if (!publicationMode) variants.good.bytes = envelope(b, body, [owner]);
    runtimeFiles['profile-contract.json'] = JSON.stringify(installedContract);
    runtimeFiles['baseline-contract.json'] = JSON.stringify(baseline.contract);
    policy.schema = b.v2.BOOT_POLICY_V2_SCHEMA;
    policy.control_plane_operations = [...b.v2.CONTROL_PLANE_V2_OPERATIONS];
    if (args['boot-policy'] === 'v3') {
      policy.schema = b.v3.BOOT_POLICY_V3_SCHEMA;
      policy.control_plane_operations = [...b.v3.CONTROL_PLANE_V3_OPERATIONS];
    }
    if (args['boot-policy'] === 'v4') {
      policy.schema = b.v4.BOOT_POLICY_V4_SCHEMA;
      policy.control_plane_operations = [...b.v4.CONTROL_PLANE_V4_OPERATIONS];
    }
    policy.runtime = {
      profile_contract_digest: digest(runtimeFiles['profile-contract.json']),
      bootstrap_baseline_digest: b.manifest.manifestDigest(baseline.body),
      bootstrap_contract_digest: digest(runtimeFiles['baseline-contract.json']),
    };
    policyBytes = JSON.stringify(policy);
    policyDigest = digest(policyBytes);
    receipt = envelope(b, receiptBody(), [root]);
    wrongRootReceipt = envelope(b, receiptBody(), [{ ...otherRoot, key_id: root.key_id }]);
    const widening = {
      schema: b.ownerReceipt.OWNER_RECEIPT_SCHEMA,
      action: 'WIDEN',
      target_key: targetKey,
      manifest_digest: b.manifest.manifestDigest(body),
      from_state: 'DISABLED',
      to_state: 'STAGED',
      intent_id: readableIntent(`practice-stage-${args.instance}`),
      issued_at: valid.effective_from,
      expires_at: valid.effective_to,
    };
    schoolTemplate = { body: structuredClone(body), widening };
    for (const [name, value, signers] of [
      ['baseline-profile', baseline.body, [owner]],
      ['school-profile', body, [owner]],
      ['school-widen', widening, [root]],
      // ADR-007 section 6: the SCHOOL cohort never leaves STAGED.
      [
        'baseline-widen-stage',
        {
          ...widening,
          manifest_digest: b.manifest.manifestDigest(baseline.body),
          intent_id: `practice-baseline-stage-${args.instance}`,
        },
        [root],
      ],
      [
        'baseline-widen-enable',
        {
          ...widening,
          manifest_digest: b.manifest.manifestDigest(baseline.body),
          from_state: 'STAGED',
          to_state: 'ENABLED',
          intent_id: `practice-baseline-enable-${args.instance}`,
        },
        [root],
      ],
    ]) {
      if (publicationMode && name.startsWith('school-')) continue;
      runtimeFiles[`${name}.body.json`] = JSON.stringify(value);
      runtimeFiles[`${name}.payload`] = b.canonical
        .signingPayload(value.schema, value)
        .toString('utf8');
      runtimeFiles[`${name}.signed.json`] = envelope(b, value, signers);
    }
  }
  const files = {
    ...runtimeFiles,
    'boot-policy.json': policyBytes,
    'boot-policy-tampered.json': policyBytes.replace(
      '"max_clock_skew_ms":5000',
      '"max_clock_skew_ms":5001'
    ),
    'boot-receipt.json': receipt,
    'boot-receipt-wrong-root.json': wrongRootReceipt,
    'artifact-manifest.json': artifactBytes,
    'build-provenance.txt': provenance,
  };
  const label = STANDIN_LABEL;
  const labelDigest = digest(label);
  let previous = null;
  for (const [variant, v] of Object.entries(variants)) {
    if (publicationMode) continue;
    const profileDigest = b.manifest.manifestDigest(v.body);
    files[`profile-${variant}.json`] = v.bytes;
    files[`standin-${variant}.sql`] = standinSql({
      target: targetKey,
      label,
      labelDigest,
      policyDigest,
      artifactDigest,
      cohort,
      tenant: args.tenant,
      school: args.school,
      artifact:
        variant === 'good'
          ? {
              digest: artifactDigest,
              bytes: artifactBytes,
              receiptDigest: digest(`practice artifact admission ${artifactDigest}`),
            }
          : null,
      disable: previous,
      profile: {
        digest: profileDigest,
        bytes: v.bytes,
        sequence: v.body.sequence,
        enabled: enabledIds,
        variant,
        receiptDigest: digest(`practice profile admission ${variant} ${profileDigest}`),
      },
    });
    previous = profileDigest;
  }
  const env = {
    PRACTICE_RELEASE_ROOT: output,
    PRACTICE_INSTANCE_ID: args.instance,
    PRACTICE_RELEASE_ENVIRONMENT: args.environment,
    PRACTICE_TARGET_KEY: targetKey,
    PRACTICE_BOOT_POLICY_DIGEST: policyDigest,
    PRACTICE_BOOT_RECEIPT_DIGEST: digest(receipt),
    PRACTICE_BOOT_RECEIPT_WRONG_ROOT_DIGEST: digest(wrongRootReceipt),
    PRACTICE_BOOT_ROOT_KEY_ID: root.key_id,
    PRACTICE_BOOT_ROOT_PUBLIC_KEY: root.public_key,
    PRACTICE_RELEASE_ALLOWLIST_JSON: JSON.stringify(allow.map((e) => e.catalogue_operation_id)),
    PRACTICE_PROFILE_ENABLED_COUNT: String(enabledIds.length),
  };
  if (baseline) {
    files['response-proof.json'] = JSON.stringify(baseline.proof);
    files['baseline-profile.json'] = baseline.bytes;
    files['baseline-contract.json'] = JSON.stringify(baseline.contract);
    env.PRACTICE_BASELINE_DIGEST = b.manifest.manifestDigest(baseline.body);
    env.PRACTICE_RESPONSE_EVIDENCE_DIGEST = baseline.proof.evidence_digest;
  }
  files['practice.env'] = `${Object.entries(env)
    .map(([k, v]) => `${k}='${v}'`)
    .join('\n')}\n`;
  const signedSchools = new Map();
  let lastSchool;
  return {
    files,
    summary: [
      `practice release root written: ${output} files=${Object.keys(files).length}`,
      `target=${targetKey} allowlist=${allow.length} enabled=${enabledIds.length} policy_digest=${policyDigest}`,
    ],
    // In-memory signing material for an in-process caller (a test). The CLI
    // never writes or prints it; it is gone when the process exits.
    keys: { owner, root, otherRoot },
    baseline,
    artifactBody,
    artifactDigest,
    policy,
    policyDigest,
    target,
    targetKey,
    // Only this closure can use this root's original in-memory signers.
    school(tenant, school) {
      const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
      if (!schoolTemplate || !uuid.test(tenant) || !uuid.test(school)) refuse('PRACTICE_SCHOOL_SCOPE_INVALID');
      const scopeId = `${tenant}|${school}`;
      if (signedSchools.has(scopeId)) return { ...signedSchools.get(scopeId) };
      const body = structuredClone(schoolTemplate.body);
      if (lastSchool) {
        body.predecessor_digest = b.manifest.manifestDigest(lastSchool);
        body.sequence = lastSchool.sequence + 1;
      }
      body.scope = { kind: 'SCHOOL', tenant_id: tenant, leaf_school_id: school };
      body.profile_manifest_id = `practice-school-${school}`;
      body.cohort = { cohort_id: `practice-school-${school}`, revision: 1 };
      const membership = b.canonical.canonicalJson([{ tenant_id: tenant, school_id: school }]);
      const change = {
        schema: b.controlDocument.COHORT_CHANGE_SCHEMA, target_key: targetKey,
        cohort_id: body.cohort.cohort_id, expected_revision: 0, new_revision: 1,
        membership_digest: digest(membership),
      };
      const widening = {
        ...schoolTemplate.widening, manifest_digest: b.manifest.manifestDigest(body),
        intent_id: readableIntent(`practice-stage-${args.instance}-${tenant}-${school}`),
      };
      const signedFiles = {
        'school-profile.body.json': JSON.stringify(body),
        'school-profile.payload': b.canonical.signingPayload(body.schema, body).toString('utf8'),
        'school-profile.signed.json': envelope(b, body, [owner]),
        'school-widen.body.json': JSON.stringify(widening),
        'school-widen.payload': b.canonical.signingPayload(widening.schema, widening).toString('utf8'),
        'school-widen.signed.json': envelope(b, widening, [root]),
        'school-cohort-change.signed.json': envelope(b, change, [root]),
        'school-membership.json': membership,
      };
      signedSchools.set(scopeId, signedFiles);
      lastSchool = body;
      return { ...signedFiles };
    },
  };
}

module.exports = { Refusal, refuse, buildPracticeRoot };
