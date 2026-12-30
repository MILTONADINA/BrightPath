import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { generatePractice } from './testing/practice-generated-root.fixtures';
import {
  admitProfileManifest,
  manifestDigest,
} from './manifest-admission.helper';
import {
  isInstalledProfileContract,
  isContractSet,
  selectProfileContract,
} from './profile-contract-set.helper';
import { sha256Digest } from './release-authority-canonical.helper';
import { prerequisiteBinding } from './control-plane-prerequisite-binding.helper';
import type { ProfileManifestBody } from './release-authority.types';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';

it('INV-SEC-265 generator pins PUBLICATION exactly and SCHOOL by kind without operator elevation', () => {
  const p = generatePractice(
    'practice-contract-set',
    'practice-local',
    true,
    true,
  );
  const bytes = readFileSync(join(p.dir, 'profile-contract.json'), 'utf8');
  const installed: unknown = JSON.parse(bytes);
  expect(isInstalledProfileContract(installed)).toBe(true);
  if (!isInstalledProfileContract(installed) || !isContractSet(installed))
    throw new Error('invalid set');
  expect(installed.contracts).toHaveLength(2);
  expect(
    p.initial_files.some(
      (name) =>
        name.startsWith('school-') ||
        name.startsWith('standin-') ||
        name.startsWith('profile-good'),
    ),
  ).toBe(false);
  const kindContract = installed.contracts.find(
    (c) => c.scope.kind === 'SCHOOL',
  );
  expect(kindContract?.scope).toEqual({ kind: 'SCHOOL' });
  expect(
    isInstalledProfileContract({
      ...installed,
      contracts: [...installed.contracts, kindContract],
    }),
  ).toBe(false);
  expect(
    isInstalledProfileContract({
      ...installed,
      contracts: installed.contracts.map((c) =>
        c.scope.kind === 'SCHOOL'
          ? {
              ...c,
              scope: {
                kind: 'SCHOOL',
                tenant_id: 'other',
                leaf_school_id: 'other',
              },
            }
          : c,
      ),
    }),
  ).toBe(false);
  expect(
    selectProfileContract(installed, {
      kind: 'PUBLICATION',
      publication_id: 'other',
    }),
  ).toBeUndefined();
  expect(p.policy.runtime?.profile_contract_digest).toBe(sha256Digest(bytes));
  const publication = JSON.parse(
    readFileSync(join(p.dir, 'publication-profile.signed.json'), 'utf8'),
  ).body as ProfileManifestBody;
  const cohort = JSON.parse(
    readFileSync(join(p.dir, 'school-profile.signed.json'), 'utf8'),
  ).body as ProfileManifestBody;
  const expected = [
    'auth.bff.web_session_login',
    'auth.bff.web_session_refresh',
    'auth.bff.web_session_logout',
    'identity.platform_administrator.invitation_issue',
    'auth.bff.setup_complete',
  ].map((id) => {
    const entry = RELEASE_CATALOGUE_ENTRIES.find(
      (e) => e.catalogue_operation_id === id,
    );
    if (!entry) throw new Error(`missing ${id}`);
    return `backend:${entry.binding}`;
  });
  expect([...publication.enabled_operations].sort()).toEqual(
    [...expected].sort(),
  );
  expect(publication.cohort).toBeNull();
  expect(publication.enabled_operations).not.toContain(
    'backend:POST /api/v1/auth/web-session/elevate',
  );
  // D14: a school principal's step-up is challenge -> verify -> elevate, all SCHOOL-scoped.
  for (const stepUp of [
    'backend:POST /api/v1/auth/web-session/mfa/challenge',
    'backend:POST /api/v1/auth/web-session/mfa/verify',
    'backend:POST /api/v1/auth/web-session/elevate',
  ]) {
    expect(publication.enabled_operations).not.toContain(stepUp);
    expect(cohort.enabled_operations).toContain(stepUp);
  }
  for (const stepUp of [
    'backend:POST /api/v1/auth/web-session/mfa/challenge',
    'backend:POST /api/v1/auth/web-session/mfa/verify',
    'backend:POST /api/v1/auth/web-session/elevate',
  ])
    expect(
      selectProfileContract(installed, cohort.scope)?.operation_scope_kinds[
        stepUp
      ],
    ).toBe('SCHOOL');
  expect(publication.predecessor_digest).toBe(manifestDigest(p.baseline_body));
  expect(publication.sequence).toBe(p.baseline_body.sequence + 1);
  expect(cohort.predecessor_digest).toBe(manifestDigest(publication));
  expect(cohort.sequence).toBe(publication.sequence + 1);
  expect(cohort.scope.kind).toBe('SCHOOL');
  for (const op of expected) {
    expect(cohort.enabled_operations).toContain(op);
    expect(
      selectProfileContract(installed, cohort.scope)?.operation_scope_kinds[op],
    ).toBe('PUBLICATION');
  }
  for (const operation of [
    'backend:POST /api/v1/auth/web-session/recovery/start',
    'backend:POST /api/v1/auth/web-session/recovery/complete',
    'backend:POST /api/v1/identity/principals/bind',
  ]) {
    for (const body of [publication, cohort])
      expect(body.enabled_operations).not.toContain(operation);
  }
  const context = {
    policy: p.policy,
    policy_digest: p.policy_digest,
    target: p.policy.deployment_targets[0],
    catalogue_digest: p.catalogue_digest,
    catalogue_ids: new Set(
      Object.keys(p.baseline_contract.operation_dependencies),
    ),
    profile_contract: installed,
    now: new Date(),
  };
  const check = (
    body: ProfileManifestBody,
    baseline: ProfileManifestBody | null,
  ) =>
    admitProfileManifest(
      p.sign(body),
      context,
      new Set([p.artifact_digest]),
      {
        manifest_digest: body.predecessor_digest ?? '',
        sequence: body.sequence - 1,
      },
      baseline,
    );
  expect(check(publication, null)).toMatchObject({ ok: true });
  expect(check(cohort, publication)).toMatchObject({ ok: true });
  expect(
    check(
      {
        ...cohort,
        scope: { kind: 'SCHOOL', tenant_id: 'other', leaf_school_id: 'other' },
      },
      publication,
    ),
  ).toMatchObject({ ok: true });
  const school = selectProfileContract(installed, cohort.scope);
  if (!school) throw new Error('missing school');
  school.evidence = {};
  const schoolEntry = installed.contracts.find(
    (c) => c.scope.kind === 'SCHOOL',
  );
  if (!schoolEntry) throw new Error('missing school entry');
  schoolEntry.evidence = school.evidence;
  expect(check(cohort, publication).ok).toBe(false);
  expect(check(publication, null).ok).toBe(true);
  for (const name of [
    'publication-widen-stage',
    'publication-widen-enable',
    'school-widen',
  ]) {
    const receipt = JSON.parse(
      readFileSync(join(p.dir, `${name}.signed.json`), 'utf8'),
    );
    expect(receipt.body.action).toBe('WIDEN');
    expect(receipt.signatures).toHaveLength(1);
    expect(receipt.signatures[0].key_id).toBe(p.root.key_id);
  }
  expect(existsSync(join(p.dir, 'school-widen-enable.signed.json'))).toBe(
    false,
  );
  console.log(
    'INV-SEC-265_GENERATOR publication=5 school_contains=5 elevate=prerequisite recovery=unlisted bind=unlisted admission=both',
  );
}, 120_000);

it('INV-SEC-265 every receipt intent the practice driver reads back passes the served lookup step-up binding', () => {
  const p = generatePractice(
    'practice-readable-intents',
    'practice-local',
    true,
    true,
  );
  for (const name of [
    'publication-widen-stage',
    'publication-widen-enable',
    'school-widen',
  ]) {
    const { intent_id } = (
      JSON.parse(readFileSync(join(p.dir, `${name}.signed.json`), 'utf8')) as {
        body: { intent_id: string };
      }
    ).body;
    // The served lookup binds the intent id itself as its idempotency key.
    expect(
      prerequisiteBinding({
        bound_operation: 'control-plane:release-authority.lookup',
        purpose: 'PLATFORM_RELEASE_CONTROL',
        idempotency_key: intent_id,
        evidence_digest: sha256Digest(intent_id),
      }),
    ).not.toBeNull();
  }
});
