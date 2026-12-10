import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { RecoveryCeremonyController } from '../auth/web-ceremonies/recovery-ceremony.controller';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { buildExecutionRegistry } from './release-authority-execution-registry.helper';
import { systemEmailExecutionDefinitions } from '../communication/email/system-email/system-email-execution.helper';
import { systemEmailConfigurationLimits } from '../communication/email/system-email/system-email-transport-configuration.helper';
import { SystemEmailReleaseAdmission } from '../communication/email/system-email/system-email-release-admission.helper';
import { systemEmailSetupBoundary, systemEmailTransportBoundary } from '../communication/email/system-email/system-email-bindings';
import { p3InvitationWorld } from '../identity/p3-invitation-world.spec-helper';
import { ReleaseAuthorityStore } from './release-authority-store.service';
import { ReleaseAuthorityGate } from './release-authority-gate.service';
import type { ReleaseAuthorityBootSource } from './release-authority-gate.helper';
import type { ProfileManifestBody, SelectableManifest } from './release-authority.types';
import { deploymentTargetKey } from './release-authority.types';
import { sha256Digest } from './release-authority-canonical.helper';
import { testPolicy, testSigner, testObservation, testProfileBody, manifestDigest, signEnvelope, TEST_CATALOGUE_DIGEST } from './testing/release-authority.fixtures';
import { PRACTICE_STACK_MARKER, PRACTICE_STACK_MARKER_VALUE } from './practice-release-stack.helper';
import { TENANT_A, SCHOOL_A } from '../auth/role-grants/role-grants.spec-helper';
import { resetPurposeKeysForTest } from '../common/purpose-keys.helper';

export const P3_NEW_IDS = ['auth.bff.setup_complete', 'communication.system_email.account_setup', 'communication.system_email.resend'] as const;
export const P3_IDS = [...P3_NEW_IDS, 'identity.invitation.issue'];

/** UNIT signed profiles over PRODUCTION compiled definitions. No test-only child
 * registry, receipt installation, real database or boot measurement is claimed. */
export async function p3AdmissionFixture(endpoint?: string) {
  const world = p3InvitationWorld();
  const target = { kind: 'SELF_HOSTED' as const, instance_id: 'bp-job-p3-unit', environment: 'practice-p3' };
  const key = deploymentTargetKey(target);
  const signer = testSigner('practice-p3-owner');
  const policy = testPolicy([{ signer, roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER', 'OWNER_APPROVER'] }], {
    deployment_targets: [target], key_registry_root: 'practice-p3-registry', recovery_root: 'practice-p3-recovery',
  });
  const bytes = JSON.stringify(policy);
  const env = { ...world.env, [PRACTICE_STACK_MARKER]: PRACTICE_STACK_MARKER_VALUE,
    ...(endpoint ? { SYSTEM_EMAIL_TRANSPORT_ENDPOINT: endpoint } : {}) };
  const ids = RELEASE_CATALOGUE_ENTRIES.filter((e) => P3_IDS.includes(e.catalogue_operation_id))
    .map((e) => `backend:${e.binding}`);
  const artifact = sha256Digest('TEST-ONLY-p3-artifact');
  const boot: ReleaseAuthorityBootSource = {
    policy_bytes: bytes, anchor_digest: sha256Digest(bytes),
    observation: testObservation({ target }), target,
    catalogue: { digest: TEST_CATALOGUE_DIGEST, ids: new Set(ids) }, artifact_manifest_digest: artifact,
  };
  const http = buildExecutionRegistry(RELEASE_CATALOGUE_ENTRIES, [{ metatype: RecoveryCeremonyController,
    handlers: [RecoveryCeremonyController.prototype.completeSetup] }], key);
  boot.execution = { definitions: new Map([...http.definitions,
    ...systemEmailExecutionDefinitions(world.prisma, RELEASE_CATALOGUE_ENTRIES, key, () => env, () => true),
  ]) };
  const rows: SelectableManifest[] = [];
  const bodies: ProfileManifestBody[] = [];
  const limits = systemEmailConfigurationLimits(env, true);
  if (!limits) throw new Error('invalid test-only configuration');
  const scopes = [{ kind: 'PUBLICATION' as const, publication_id: key },
    { kind: 'SCHOOL' as const, tenant_id: TENANT_A, leaf_school_id: SCHOOL_A }];
  for (const scope of scopes) {
    const body = testProfileBody(artifact, {
      profile_manifest_id: `practice-p3-${scope.kind}`, target, scope,
      cohort: scope.kind === 'SCHOOL' ? { cohort_id: 'practice-p3-cohort', revision: 1 } : null,
      enabled_operations: ids, dependencies: {}, policy_limits: { ...limits },
      credential_channels: {}, surface_channel: { surface: 'PORTAL', channel: 'web-production' },
    });
    bodies.push(body);
    rows.push({ manifest_digest: manifestDigest(body), target_key: key,
      state: scope.kind === 'SCHOOL' ? 'STAGED' : 'ENABLED', cohort: body.cohort, scope_kind: scope.kind, sequence: 1,
      effective_from: new Date(body.effective_from), effective_to: new Date(body.effective_to),
      enabled_operations: body.enabled_operations, policy_digest: sha256Digest(bytes),
      artifact_manifest_digest: artifact, manifest_bytes: signEnvelope(body, [signer]) });
  }
  const state = { generation: 1n, manifests: rows };
  const store = new ReleaseAuthorityStore(world.prisma);
  jest.spyOn(store, 'snapshot').mockImplementation(async () => ({ ...state, target_key: key, now: new Date() }));
  jest.spyOn(store, 'generation').mockImplementation(async () => state.generation);
  jest.spyOn(store, 'cohortAssignments').mockResolvedValue([{
    tenant_id: TENANT_A, school_id: SCHOOL_A, cohort_id: 'practice-p3-cohort', revision: 1,
    generation: 1, effective_from: new Date('2026-01-01'), effective_to: new Date('2027-01-01'),
  }]);
  const gate = new ReleaseAuthorityGate(store, boot);
  const admission = new SystemEmailReleaseAdmission(gate, boot);
  const effectId = await world.reserveTransport();
  const invoke = async (id: string, input: object = {}) => {
    if (id === 'auth.bff.setup_complete') {
      const req = { ...input, method: 'POST', route: { path: '/api/v1/auth/web-session/setup/complete' } };
      const context = new ExecutionContextHost([req], RecoveryCeremonyController, RecoveryCeremonyController.prototype.completeSetup);
      await gate.admitRestricted(context);
      await gate.completeAdmission(context);
    } else {
      await gate.admitExecution(id === 'communication.system_email.account_setup' ? systemEmailSetupBoundary : systemEmailTransportBoundary,
        id === 'communication.system_email.account_setup'
          ? { ...input, kind: 'system', purpose: 'ACCOUNT_SETUP_LINK', issuanceId: world.source.id }
          : { ...input, effectId });
    }
    return 'ADMIT';
  };
  const resign = () => rows.forEach((row, i) => {
    row.manifest_digest = manifestDigest(bodies[i]);
    row.enabled_operations = [...bodies[i].enabled_operations];
    row.manifest_bytes = signEnvelope(bodies[i], [signer]);
  });
  return { ...world, env, boot, gate, admission, effectId, invoke, state, rows, bodies, resign,
    omit: (id: string) => {
      const entry = RELEASE_CATALOGUE_ENTRIES.find((e) => e.catalogue_operation_id === id);
      if (!entry) throw new Error('unknown test operation');
      bodies.forEach((b) => { b.enabled_operations = b.enabled_operations.filter((op) => op !== `backend:${entry.binding}`); });
      resign();
    },
    corrupt: () => rows.forEach((r, i) => { r.manifest_bytes = signEnvelope(bodies[i], [testSigner('practice-untrusted')]); }),
  };
}

export async function p3AuthorityMatrix(id: string) {
  const saved = process.env.ENCRYPTION_KEY;
  process.env.ENCRYPTION_KEY = 'test-only-p3-authority-matrix';
  resetPurposeKeysForTest();
  try {
    const w = await p3AdmissionFixture();
    const positive = await w.invoke(id);
    const callerScope = await w.invoke(id, { tenant_id: 'foreign', school_id: 'sibling', role: 'platform_operator' });
    w.omit(id);
    let afterRevocation = 'ADMIT';
    try { await w.invoke(id); } catch { afterRevocation = 'REFUSED'; }
    return { positive, callerScope, afterRevocation };
  } finally {
    if (saved === undefined) delete process.env.ENCRYPTION_KEY; else process.env.ENCRYPTION_KEY = saved;
    resetPurposeKeysForTest();
  }
}
