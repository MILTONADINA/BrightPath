/**
 * ADR-007 section 6 / D10-9, T3 (ii): the cohort-free PUBLICATION baseline of
 * a target, built by `practiceBaselineBody`, signed by a practice key and
 * accepted by the REAL admission store (Prisma over PostgreSQL/PGlite with
 * the repository's migrations), never a fake.
 */
import { PRE_PRINCIPAL_EXECUTION_IDS } from '../common/release-pre-principal-ids';
import { ReleaseAuthorityAdmissionStore } from './release-authority-admission.service';
import {
  practiceBaselineBody,
  practiceBaselineContract,
  type PracticeBaselineInput,
} from './practice-baseline-manifest.helper';
import {
  startReleaseAuthorityDb,
  type ReleaseAuthorityDb,
} from './testing/release-authority-pglite.fixtures';
import { practiceWorld } from './testing/practice-flow.fixtures';

const world = practiceWorld();
const input = (): PracticeBaselineInput => ({
  target: world.target,
  artifact_manifest_digest: world.artifact_digest,
  catalogue_digest: world.catalogue_digest,
  catalogue_ids: world.context().catalogue_ids,
  proof: world.proof,
  sequence: 1,
  effective_from: world.from,
  effective_to: world.to,
});
const intent = (n: string) => ({
  intent_id: `intent-${n}`,
  request_id: `req-${n}`,
  actor_ref: 'practice-operator',
});

describe('practice PUBLICATION baseline manifest', () => {
  let db: ReleaseAuthorityDb;
  let admissions: ReleaseAuthorityAdmissionStore;
  beforeAll(async () => {
    db = await startReleaseAuthorityDb();
    admissions = new ReleaseAuthorityAdmissionStore(db.prisma);
    const artifact = await admissions.admitArtifact(
      world.artifact_bytes,
      world.context(),
      intent('artifact'),
    );
    expect(artifact.outcome).toBe('ADMITTED');
  }, 120_000);
  afterAll(async () => {
    await db.stop();
  });

  const contract = () => practiceBaselineContract(input());

  it('is cohort-free, scoped to its own target key and lists exactly the three ids of the single leaf', () => {
    const body = practiceBaselineBody(input());
    expect(body.cohort).toBeNull();
    expect(body.scope).toEqual({
      kind: 'PUBLICATION',
      publication_id: world.target_key,
    });
    expect(body.enabled_operations).toEqual([...PRE_PRINCIPAL_EXECUTION_IDS]);
    expect(body.enabled_operations).toHaveLength(3);
  });

  it('is refused when signed by a key the policy does not list', async () => {
    const out = await admissions.admitProfile(
      world.sign(practiceBaselineBody(input()), world.stranger),
      world.context(contract()),
      intent('stranger'),
    );
    expect(out).toEqual({
      outcome: 'REFUSED',
      findings: expect.arrayContaining([
        `SIGNER_UNKNOWN:${world.stranger.key_id}`,
      ]),
    });
  });

  it('is refused when its publication id is not its own target key', async () => {
    const body = practiceBaselineBody(input());
    body.scope = { kind: 'PUBLICATION', publication_id: 'self-hosted:x:y' };
    const out = await admissions.admitProfile(
      world.sign(body),
      world.context(contract()),
      intent('other-key'),
    );
    expect(out).toEqual({
      outcome: 'REFUSED',
      findings: expect.arrayContaining(['PUBLICATION_SCOPE_NOT_TARGET_KEY']),
    });
  });

  it('is refused when one of the three pre-principal operations is missing', async () => {
    const body = practiceBaselineBody(input());
    const dropped = PRE_PRINCIPAL_EXECUTION_IDS[2];
    body.enabled_operations = body.enabled_operations.filter(
      (op) => op !== dropped,
    );
    const out = await admissions.admitProfile(
      world.sign(body),
      world.context(contract()),
      intent('missing-one'),
    );
    expect(out).toEqual({
      outcome: 'REFUSED',
      findings: expect.arrayContaining([
        `BASELINE_PRE_PRINCIPAL_MISSING:${dropped}`,
      ]),
    });
  });

  it('is accepted by the real store, written DISABLED with no cohort', async () => {
    const body = practiceBaselineBody(input());
    const out = await admissions.admitProfile(
      world.sign(body),
      world.context(contract()),
      intent('baseline'),
    );
    expect(out.outcome).toBe('ADMITTED');
    const row = await db.prisma.release_authority_activations.findFirst({
      where: { target_key: world.target_key },
    });
    expect(row).toMatchObject({ state: 'DISABLED', cohort_id: null });
  });
});
