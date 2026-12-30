/**
 * ADR-007 T5 in the practice flow: the pre-principal response proof of the
 * built artifact is the profile contract at ENABLED. Each variant is built
 * SELF-CONSISTENT (body bindings, contract and evidence digest all follow the
 * altered proof), so the single property under test is the only defect. All
 * run through the REAL stores over PostgreSQL (PGlite) with the repository's
 * migrations.
 */
import {
  sha256Digest,
  canonicalJson,
} from './release-authority-canonical.helper';
import { ReleaseAuthorityAdmissionStore } from './release-authority-admission.service';
import { ReleaseAuthorityStore } from './release-authority-store.service';
import {
  practiceBaselineBody,
  practiceBaselineContract,
  type PracticeBaselineInput,
} from './practice-baseline-manifest.helper';
import {
  prePrincipalResponseProven,
  type PrePrincipalResponseProof,
} from './pre-principal-response-evidence.helper';
import { manifestDigest } from './manifest-admission.helper';
import { deploymentTargetKey } from './release-authority.types';
import {
  startReleaseAuthorityDb,
  type ReleaseAuthorityDb,
} from './testing/release-authority-pglite.fixtures';
import { practiceWorld } from './testing/practice-flow.fixtures';

const DAY = 86_400_000;

/** A proof that is internally consistent after the change (digest recomputed). */
function reproved(
  proof: PrePrincipalResponseProof,
  change: Partial<PrePrincipalResponseProof>,
): PrePrincipalResponseProof {
  const { evidence_digest: _drop, ...payload } = { ...proof, ...change };
  return { ...payload, evidence_digest: sha256Digest(canonicalJson(payload)) };
}

describe('practice flow: the response proof at ENABLED', () => {
  let db: ReleaseAuthorityDb;
  let admissions: ReleaseAuthorityAdmissionStore;
  let store: ReleaseAuthorityStore;
  let n = 0;
  beforeAll(async () => {
    db = await startReleaseAuthorityDb();
    admissions = new ReleaseAuthorityAdmissionStore(db.prisma);
    store = new ReleaseAuthorityStore(db.prisma);
  }, 120_000);
  afterAll(async () => {
    await db.stop();
  });

  /** A fresh practice target with its artifact admitted; the baseline is offered. */
  async function offered(
    change: (
      world: ReturnType<typeof practiceWorld>,
    ) => Partial<PracticeBaselineInput>,
  ) {
    n += 1;
    const world = practiceWorld({
      kind: 'SELF_HOSTED',
      instance_id: `practice-evidence-${n}`,
      environment: 'practice-local-staging',
    });
    const input: PracticeBaselineInput = {
      target: world.target,
      artifact_manifest_digest: world.artifact_digest,
      catalogue_digest: world.catalogue_digest,
      catalogue_ids: world.context().catalogue_ids,
      proof: world.proof,
      sequence: 1,
      effective_from: world.from,
      effective_to: world.to,
      ...change(world),
    };
    const intent = (what: string) => ({
      intent_id: `intent-${n}-${what}`,
      request_id: `req-${n}-${what}`,
      actor_ref: 'practice-operator',
    });
    const artifact = await admissions.admitArtifact(
      world.artifact_bytes,
      world.context(),
      intent('artifact'),
    );
    expect(artifact.outcome).toBe('ADMITTED');
    const body = practiceBaselineBody(input);
    const contract = practiceBaselineContract(input);
    const admitted = await admissions.admitProfile(
      world.sign(body),
      world.context(contract),
      intent('baseline'),
    );
    const digest = manifestDigest(body);
    const move = (
      from: 'DISABLED' | 'STAGED',
      to: 'STAGED' | 'ENABLED',
      row: number,
    ) => {
      const id = `intent-${n}-${from}-${to}`;
      return {
        target_key: deploymentTargetKey(world.target),
        manifest_digest: digest,
        from,
        to,
        expected_row_version: row,
        intent_id: id,
        request_id: `req-${id}`,
        actor_ref: 'practice-operator',
        owner_receipt: world.receipt({
          manifest_digest: digest,
          from,
          to,
          intent_id: id,
        }),
      };
    };
    return { world, contract, admitted, move };
  }

  async function staged() {
    const flow = await offered(() => ({}));
    expect(flow.admitted.outcome).toBe('ADMITTED');
    const first = await store.transition(
      flow.move('DISABLED', 'STAGED', 1),
      flow.world.policy,
      flow.contract,
    );
    expect(first.outcome).toBe('COMMITTED');
    return {
      ...flow,
      enable: (contract = flow.contract) =>
        store.transition(
          flow.move('STAGED', 'ENABLED', 2),
          flow.world.policy,
          contract,
        ),
    };
  }

  it('the proof of this artifact, with a covering window and the order, enables the baseline', async () => {
    const flow = await staged();
    expect(await flow.enable()).toMatchObject({
      outcome: 'COMMITTED',
      state: 'ENABLED',
    });
  });

  it('refuses ENABLED when the contract carries no proof', async () => {
    const flow = await staged();
    const bare = { ...flow.contract };
    delete bare.pre_principal_response_proof;
    expect(await flow.enable(bare)).toEqual({
      outcome: 'REFUSED',
      code: 'FORBIDDEN_EDGE',
    });
  });

  // Each variant is self-consistent, so its single defect is the only reason
  // for the refusal. Admission and ENABLED use the same proof check.
  it('refuses a self-consistent proof produced for another artifact digest', async () => {
    const flow = await offered((w) => ({
      proof: reproved(w.proof, {
        artifact_manifest_digest: sha256Digest('another-artifact'),
      }),
    }));
    expect(flow.admitted).toEqual({
      outcome: 'REFUSED',
      findings: ['PRE_PRINCIPAL_RESPONSE_EVIDENCE_INVALID'],
    });
  });

  it('refuses a self-consistent proof whose observations are in the wrong order', async () => {
    const flow = await offered((w) => ({
      proof: reproved(w.proof, {
        observations: [...w.proof.observations].reverse(),
      }),
    }));
    expect(flow.admitted).toEqual({
      outcome: 'REFUSED',
      findings: ['PRE_PRINCIPAL_RESPONSE_EVIDENCE_INVALID'],
    });
  });

  it('refuses an evidence window that does not cover the baseline window', async () => {
    const flow = await offered((w) => ({
      evidence_window: {
        effective_from: w.from,
        effective_to: new Date(Date.parse(w.to) - DAY).toISOString(),
      },
    }));
    expect(flow.admitted).toMatchObject({
      outcome: 'REFUSED',
      findings: expect.arrayContaining([
        expect.stringMatching(/^EVIDENCE_STALE:/),
      ]),
    });
  });
});

describe('practice flow: the ENABLED proof check in isolation (no store)', () => {
  const world = practiceWorld();
  const base = (): PracticeBaselineInput => ({
    target: world.target,
    artifact_manifest_digest: world.artifact_digest,
    catalogue_digest: world.catalogue_digest,
    catalogue_ids: world.context().catalogue_ids,
    proof: world.proof,
    sequence: 1,
    effective_from: world.from,
    effective_to: world.to,
  });
  const proven = (input: PracticeBaselineInput) =>
    prePrincipalResponseProven(
      practiceBaselineBody(input),
      practiceBaselineContract(input),
      new Date(),
    );

  it('accepts the proof of this artifact', () => {
    expect(proven(base())).toBe(true);
  });

  it('refuses a self-consistent proof with the observations in another order', () => {
    expect(
      proven({
        ...base(),
        proof: reproved(world.proof, {
          observations: [...world.proof.observations].reverse(),
        }),
      }),
    ).toBe(false);
  });

  it('refuses a window that covers now but ends before the baseline window ends', () => {
    expect(
      proven({
        ...base(),
        evidence_window: {
          effective_from: world.from,
          effective_to: new Date(Date.parse(world.to) - DAY).toISOString(),
        },
      }),
    ).toBe(false);
  });

  it('refuses a window that begins after the baseline window begins', () => {
    expect(
      proven({
        ...base(),
        evidence_window: {
          effective_from: new Date(
            Date.parse(world.from) + 60_000,
          ).toISOString(),
          effective_to: world.to,
        },
      }),
    ).toBe(false);
  });
});
