/**
 * ADR-007 roadmap item 11, end to end at repository level: the practice
 * target's path to ENABLED, by the path the signed text describes.
 *
 *   generate the practice root (the generator's own builder, keys in memory,
 *   nothing private written) -> the cohort-free PUBLICATION baseline and the
 *   response proof of the built artifact -> admit artifact, baseline, cohort
 *   (DISABLED) -> baseline DISABLED -> STAGED -> ENABLED with practice-signed
 *   owner receipts -> cohort DISABLED -> STAGED.
 *
 * Every transition goes through the real ReleaseAuthorityControlService, the
 * operator-session adapter (the session authority is the only test double:
 * who holds it is an open question), the real stores and PostgreSQL (PGlite)
 * with the repository's migrations. Each refusal on the way is asserted.
 * Practice evidence only; it never satisfies RELEASE-AUTH-AC-012.
 */
import { manifestDigest } from './manifest-admission.helper';
import { ReleaseAuthorityAdmissionStore } from './release-authority-admission.service';
import { ReleaseAuthorityControlService } from './release-authority-control.service';
import { ReleaseAuthorityControlStore } from './release-authority-control-store.service';
import { ReleaseAuthorityStore } from './release-authority-store.service';
import {
  OperatorSessionControlAuthority,
  type ControlContextSource,
  type OperatorSessionSource,
} from './release-authority-operator-session.adapter';
import {
  transitionIdempotencyKey,
  transitionRequestDigest,
  type TransitionRequest,
} from './release-authority-transition.helper';
import type { ReleaseActivationState } from '../release-activation/release-activation-states';
import type {
  ProfileAdmissionContract,
  ProfileManifestBody,
} from './release-authority.types';
import {
  canonicalJson,
  sha256Digest,
} from './release-authority-canonical.helper';
import {
  ownerReceipt,
  signEnvelope,
} from './testing/release-authority.fixtures';
import { COHORT_CHANGE_SCHEMA } from './release-authority-control-document.helper';
import {
  generatePractice,
  type GeneratedPractice,
} from './testing/practice-generated-root.fixtures';
import {
  startReleaseAuthorityDb,
  type ReleaseAuthorityDb,
} from './testing/release-authority-pglite.fixtures';

const ACTOR = 'practice-owner-principal';
const TENANT = '20000000-0000-4000-8000-00000000000a';
const SCHOOL = '20000000-0000-4000-8000-0000000000b1';

describe('practice target: DISABLED -> ENABLED baseline, then a cohort DISABLED -> STAGED', () => {
  let db: ReleaseAuthorityDb;
  let p: GeneratedPractice;
  let control: ReleaseAuthorityControlService;
  let contract: ProfileAdmissionContract;
  let cohortContract: ProfileAdmissionContract;
  let current: TransitionRequest | null = null;
  let baselineDigest = '';
  let cohortDigest = '';
  let n = 0;

  const sessions: OperatorSessionSource = {
    // ADR-007 Amendment 4 ruling R1: the step-up spend (always granted here).
    consume: async () => true,
    resolve: async () =>
      current && {
        principal: ACTOR,
        owner: true,
        platform_operator: true,
        mfa_stepped_up: true,
        channel: 'OPERATOR',
        csrf_verified: false,
        rate_limit_allowed: true,
        idempotency_key: transitionIdempotencyKey(current),
        evidence_digest: transitionRequestDigest(current),
      },
  };
  const contexts: ControlContextSource = {
    resolve: async () => ({
      policy: p.policy,
      policy_digest: p.policy_digest,
      target: p.policy.deployment_targets[0],
      catalogue_digest: p.catalogue_digest,
      catalogue_ids: new Set<string>(),
      profile_contract:
        current?.manifest_digest === cohortDigest ? cohortContract : contract,
      now: new Date(),
    }),
  };

  const receipt = (
    digest: string,
    from: ReleaseActivationState,
    to: ReleaseActivationState,
    id: string,
    over: { target_key?: string; online?: boolean } = {},
  ) =>
    ownerReceipt(
      over.online ? p.owner : p.root,
      {
        target_key: over.target_key ?? p.target_key,
        manifest_digest: digest,
        from,
        to,
        intent_id: id,
      },
      {
        issued_at: p.baseline_body.effective_from,
        expires_at: p.baseline_body.effective_to,
      },
    );
  const move = async (
    digest: string,
    from: ReleaseActivationState,
    to: ReleaseActivationState,
    row: number,
    withReceipt: false | { target_key?: string; online?: boolean } = {},
  ) => {
    n += 1;
    const id = `intent-${n}`;
    const request: TransitionRequest = {
      target_key: p.target_key,
      manifest_digest: digest,
      from,
      to,
      expected_row_version: row,
      intent_id: id,
      request_id: `req-${n}`,
      actor_ref: ACTOR,
      owner_receipt: withReceipt
        ? receipt(digest, from, to, id, withReceipt)
        : null,
    };
    current = request;
    return control.transition('practice-session', request);
  };

  beforeAll(async () => {
    p = generatePractice();
    db = await startReleaseAuthorityDb();
    const admissions = new ReleaseAuthorityAdmissionStore(db.prisma);
    control = new ReleaseAuthorityControlService(
      admissions,
      new ReleaseAuthorityStore(db.prisma),
      new OperatorSessionControlAuthority(sessions, contexts),
      new ReleaseAuthorityControlStore(db.prisma),
    );
    const baseCtx = {
      policy: p.policy,
      policy_digest: p.policy_digest,
      target: p.policy.deployment_targets[0],
      catalogue_digest: p.catalogue_digest,
      catalogue_ids: new Set(
        Object.keys(p.baseline_contract.operation_dependencies),
      ),
      observed_build: p.observed_build,
      now: new Date(),
    };
    const intent = (what: string) => ({
      intent_id: `admit-${what}`,
      request_id: `admit-req-${what}`,
      actor_ref: ACTOR,
    });
    expect(
      await admissions.admitArtifact(p.artifact_bytes, baseCtx, intent('a')),
    ).toMatchObject({ outcome: 'ADMITTED' });
    expect(
      await admissions.admitProfile(
        p.baseline_bytes,
        { ...baseCtx, profile_contract: p.baseline_contract },
        intent('b'),
      ),
    ).toMatchObject({ outcome: 'ADMITTED' });
    baselineDigest = manifestDigest(p.baseline_body);
    // The cohort of one practice school: the baseline's three operations,
    // school scope, chained after the baseline.
    const cohort: ProfileManifestBody = {
      ...p.baseline_body,
      profile_manifest_id: 'practice-cohort-1',
      predecessor_digest: baselineDigest,
      sequence: p.baseline_body.sequence + 1,
      cohort: { cohort_id: 'practice-cohort', revision: 1 },
      scope: { kind: 'SCHOOL', tenant_id: TENANT, leaf_school_id: SCHOOL },
    };
    cohortContract = {
      ...p.baseline_contract,
      scope: cohort.scope,
    };
    expect(
      await admissions.admitProfile(
        p.sign(cohort),
        { ...baseCtx, profile_contract: cohortContract },
        intent('c'),
      ),
    ).toMatchObject({ outcome: 'ADMITTED' });
    cohortDigest = manifestDigest(cohort);
    contract = p.baseline_contract;
  }, 240_000);
  afterAll(async () => {
    await db.stop();
  });

  const refused = (code: string) => ({ outcome: 'REFUSED', code });
  const committed = (state: ReleaseActivationState) => ({
    outcome: 'COMMITTED',
    state,
  });

  it('refuses a cohort DISABLED -> STAGED while the baseline is not ENABLED, even with a valid receipt', async () => {
    const out = await move(cohortDigest, 'DISABLED', 'STAGED', 1, {});
    expect(out).toEqual(refused('FORBIDDEN_EDGE'));
  });

  it('refuses the baseline DISABLED -> STAGED with no receipt, with a receipt for another target and with an online-key receipt', async () => {
    const noReceipt = await move(
      baselineDigest,
      'DISABLED',
      'STAGED',
      1,
      false,
    );
    expect(noReceipt).toEqual(refused('OWNER_RECEIPT_REQUIRED'));
    const otherTarget = await move(baselineDigest, 'DISABLED', 'STAGED', 1, {
      target_key: `${p.target_key}-other`,
    });
    expect(otherTarget).toEqual(refused('OWNER_RECEIPT_REQUIRED'));
    // D-CP-4: an online owner key may not sign a widening receipt.
    const online = await move(baselineDigest, 'DISABLED', 'STAGED', 1, {
      online: true,
    });
    expect(online).toEqual(refused('OWNER_RECEIPT_REQUIRED'));
  });

  it('stages the baseline with the root-signed receipt', async () => {
    expect(
      await move(baselineDigest, 'DISABLED', 'STAGED', 1, {}),
    ).toMatchObject(committed('STAGED'));
  });

  it('refuses STAGED -> ENABLED with no receipt and with evidence for another artifact digest', async () => {
    expect(await move(baselineDigest, 'STAGED', 'ENABLED', 2, false)).toEqual(
      refused('OWNER_RECEIPT_REQUIRED'),
    );
    const real = contract;
    const foreign = sha256Digest('another-artifact');
    const { evidence_digest: _own, ...payload } = p.proof;
    const otherPayload = { ...payload, artifact_manifest_digest: foreign };
    const other = {
      ...otherPayload,
      evidence_digest: sha256Digest(canonicalJson(otherPayload)),
    };
    contract = {
      ...real,
      pre_principal_response_proof: other,
      bindings: real.bindings.map((b) => ({
        ...b,
        evidence_digest: other.evidence_digest,
      })),
      evidence: { [other.evidence_digest]: Object.values(real.evidence)[0] },
    };
    try {
      expect(await move(baselineDigest, 'STAGED', 'ENABLED', 2, {})).toEqual(
        refused('FORBIDDEN_EDGE'),
      );
    } finally {
      contract = real;
    }
  });

  it('enables the baseline with the root-signed receipt and the response proof of this artifact', async () => {
    expect(
      await move(baselineDigest, 'STAGED', 'ENABLED', 2, {}),
    ).toMatchObject(committed('ENABLED'));
  });

  it('refuses the cohort DISABLED -> STAGED with no receipt and with a receipt for another target', async () => {
    expect(await move(cohortDigest, 'DISABLED', 'STAGED', 1, false)).toEqual(
      refused('OWNER_RECEIPT_REQUIRED'),
    );
    expect(
      await move(cohortDigest, 'DISABLED', 'STAGED', 1, {
        target_key: `${p.target_key}-other`,
      }),
    ).toEqual(refused('OWNER_RECEIPT_REQUIRED'));
  });

  it('stages the cohort now that the baseline is ENABLED', async () => {
    await db.prisma
      .$executeRaw`INSERT INTO public.tenants (id) VALUES (${TENANT}::uuid)`;
    await db.prisma
      .$executeRaw`INSERT INTO public.organizations (id) VALUES (${SCHOOL}::uuid)`;
    const membership = canonicalJson([
      { tenant_id: TENANT, school_id: SCHOOL },
    ]);
    const change = signEnvelope(
      {
        schema: COHORT_CHANGE_SCHEMA,
        target_key: p.target_key,
        cohort_id: 'practice-cohort',
        expected_revision: 0,
        new_revision: 1,
        membership_digest: sha256Digest(membership),
      },
      [p.root],
    );
    expect(
      await new ReleaseAuthorityControlStore(db.prisma).changeCohort(
        change,
        membership,
        {
          policy: p.policy,
          policy_digest: p.policy_digest,
          target: p.policy.deployment_targets[0],
          catalogue_digest: p.catalogue_digest,
          catalogue_ids: new Set(Object.keys(contract.operation_dependencies)),
          profile_contract: cohortContract,
          now: new Date(),
        },
        ACTOR,
      ),
    ).toMatchObject({ outcome: 'COMMITTED', revision: 1 });
    expect(await move(cohortDigest, 'DISABLED', 'STAGED', 1, {})).toMatchObject(
      committed('STAGED'),
    );
  });
});
