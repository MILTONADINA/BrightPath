/**
 * ADR-007 work package 4 race battery against real PostgreSQL (plan item 4:
 * "mocks alone are not acceptance evidence"). Runs the production store,
 * admission and control-effect code with truly concurrent serializable
 * transactions on separate connections, against the real release-authority
 * migrations, in a runner-owned dedicated local database.
 *
 * Pattern: src/common/natural-key-lock.postgres.integration.spec.ts. Without
 * BP_RELEASE_AUTHORITY_POSTGRES_URL only the harness-admission case registers,
 * so a skipped battery can never read as a pass. Disposable in-memory test
 * keys only; nothing here installs a boot policy.
 */
import { readFileSync } from 'fs';
import { join } from 'path';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import type { PrismaService } from '../prisma/prisma.service';
import {
  manifestDigest,
  type AdmissionContext,
} from './manifest-admission.helper';
import { sha256Digest } from './release-authority-canonical.helper';
import { ReleaseAuthorityAdmissionStore } from './release-authority-admission.service';
import { ReleaseAuthorityControlStore } from './release-authority-control-store.service';
import {
  COHORT_CHANGE_SCHEMA,
  KEY_REVOCATION_SCHEMA,
} from './release-authority-control-document.helper';
import { canonicalJson } from './release-authority-canonical.helper';
import { ReleaseAuthorityStore } from './release-authority-store.service';
import type { TransitionRequest } from './release-authority-transition.helper';
import {
  deploymentTargetKey,
  type DeploymentTarget,
} from './release-authority.types';
import {
  TEST_CATALOGUE_DIGEST,
  TEST_CATALOGUE_IDS,
  TEST_OPS,
  ownerReceipt,
  signEnvelope,
  testArtifactBody,
  testBuildObservation,
  testPolicy,
  testProfileBody,
  testProfileContract,
  testSigner,
  withPrePrincipalContract,
  withPrePrincipalOps,
} from './testing/release-authority.fixtures';
import { responseFixture } from './testing/response-evidence.fixtures';

const URL_ENV = 'BP_RELEASE_AUTHORITY_POSTGRES_URL';
function ownedDatabaseUrl(): string {
  const raw = process.env[URL_ENV];
  if (!raw) throw new Error(`${URL_ENV} is required`);
  const url = new URL(raw);
  if (
    !['localhost', '127.0.0.1', '::1'].includes(url.hostname) ||
    !/^brightpath_release_authority_race_[a-z0-9_]+$/.test(
      url.pathname.slice(1),
    )
  )
    throw new Error(
      'The release-authority race battery requires its dedicated local database',
    );
  return raw;
}

if (!process.env[URL_ENV]) {
  describe('release-authority race battery harness admission', () => {
    it('requires an explicitly supplied runner-owned database, without ambient fallback', () => {
      expect(ownedDatabaseUrl).toThrow(`${URL_ENV} is required`);
    });
    it('requires the runner-supplied migrations path, without a mount-relative fallback (INV-VERIFY-097)', () => {
      const saved = process.env[MIGRATIONS_ENV];
      delete process.env[MIGRATIONS_ENV];
      try {
        expect(migrationsDir).toThrow(`${MIGRATIONS_ENV} is required`);
      } finally {
        if (saved !== undefined) process.env[MIGRATIONS_ENV] = saved;
      }
    });
  });
}

// INV-VERIFY-014: behavioural cases register only against a real database.
const describePg = process.env[URL_ENV]
  ? describe
  : (_name: string, _suite: () => void): void => undefined;

// INV-VERIFY-097: supabase/migrations is outside backend/. The runner that owns
// the disposable database supplies its absolute path; an unset input fails
// loudly rather than falling back to a mount-relative guess.
const MIGRATIONS_ENV = 'MIGRATIONS_DIR';
function migrationsDir(): string {
  const dir = process.env[MIGRATIONS_ENV];
  if (!dir) {
    throw new Error(
      `${MIGRATIONS_ENV} is required for the release-authority race battery`,
    );
  }
  return dir;
}
const SCHEMA_FILES = [
  '20261118140000_release_authority_control_plane.sql',
  '20261122200000_adr007_control_plane_completion.sql',
];
/** Stubs for the only foreign tables the release-authority migrations reference. */
const BASE_SCHEMA = `
  DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN CREATE ROLE service_role NOLOGIN BYPASSRLS; END IF;
  END $$;
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
  CREATE TABLE public.organizations (id uuid PRIMARY KEY);`;

const root = testSigner('race-disposable-root');
const online = testSigner('race-disposable-online-owner');
const victim = testSigner('race-disposable-signer');
const policy = testPolicy([
  { signer: root, roles: ['OWNER_APPROVER', 'RECOVERY_ROOT'] },
  { signer: online, roles: ['OWNER_APPROVER'] },
  { signer: victim, roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER'] },
]);
const RECEIPT_WINDOW = {
  issued_at: '2026-01-01T00:00:00.000Z',
  expires_at: '2099-01-01T00:00:00.000Z',
};
let targets = 0;

/** A fresh deployment target per case: fences, manifests and digests never collide. */
function freshTarget(withResponseProof = false) {
  targets += 1;
  const target: DeploymentTarget = {
    kind: 'SELF_HOSTED',
    instance_id: `race-${process.pid}-${Date.now()}-${targets}`,
    environment: 'local-test',
  };
  const response = withResponseProof ? responseFixture(target) : null;
  const artifact = response?.artifact ?? testArtifactBody({ target });
  const ART = manifestDigest(artifact);
  const ctx: AdmissionContext = {
    policy,
    policy_digest: sha256Digest('race-policy'),
    target,
    catalogue_digest: TEST_CATALOGUE_DIGEST,
    catalogue_ids: TEST_CATALOGUE_IDS,
    now: new Date('2026-06-01T00:00:00Z'),
    observed_build: response
      ? {
          members: response.artifact.members,
          provenance_digest: response.artifact.provenance_digest,
        }
      : testBuildObservation(),
    profile_contract: {
      ...testProfileContract(),
      artifact_manifest_digest: ART,
    },
  };
  return {
    target,
    key: deploymentTargetKey(target),
    artifact,
    ART,
    ctx,
    response,
  };
}

describePg(
  'ADR-007 control plane against real PostgreSQL (concurrent serializable transactions)',
  () => {
    let pool: Pool;
    let appPool: Pool;
    let prisma: PrismaService;
    let admissions: ReleaseAuthorityAdmissionStore;
    let store: ReleaseAuthorityStore;
    let control: ReleaseAuthorityControlStore;

    beforeAll(async () => {
      const url = ownedDatabaseUrl();
      pool = new Pool({ connectionString: url, max: 4 });
      const { rows } = await pool.query<{ ready: string | null }>(
        `SELECT to_regclass('public.release_authority_key_revocations')::text AS ready`,
      );
      if (rows[0].ready === null) {
        const { rows: tables } = await pool.query<{ n: string }>(
          `SELECT count(*)::text AS n FROM pg_tables WHERE schemaname = 'public'`,
        );
        if (tables[0].n !== '0')
          throw new Error('refusing to bootstrap a non-empty database');
        await pool.query(BASE_SCHEMA);
        for (const file of SCHEMA_FILES)
          await pool.query(readFileSync(join(migrationsDir(), file), 'utf8'));
      }
      // The production client shape over a spec-owned pool (so teardown can end
      // it); separate connections give the transactions real concurrency.
      appPool = new Pool({ connectionString: url, max: 8 });
      prisma = Object.assign(
        new PrismaClient({
          adapter: new PrismaPg(appPool, { schema: 'public' }),
        }),
        {
          onModuleInit: async () => undefined,
          onModuleDestroy: async () => undefined,
        },
      );
      admissions = new ReleaseAuthorityAdmissionStore(prisma);
      store = new ReleaseAuthorityStore(prisma);
      control = new ReleaseAuthorityControlStore(prisma);
    });

    afterAll(async () => {
      await prisma?.$disconnect();
      await appPool?.end();
      await pool?.end();
    });

    const intent = (id: string) => ({
      intent_id: id,
      request_id: `req-${id}`,
      actor_ref: 'race-operator',
    });
    async function admit(t: ReturnType<typeof freshTarget>, profiles: number) {
      expect(
        (
          await admissions.admitArtifact(
            signEnvelope(t.artifact, [victim]),
            t.ctx,
            intent(`${t.key}:art`),
          )
        ).outcome,
      ).toBe('ADMITTED');
      const digests: string[] = [];
      for (let i = 1; i <= profiles; i += 1) {
        const body = testProfileBody(t.ART, {
          target: t.target,
          sequence: i,
          predecessor_digest: digests.at(-1) ?? null,
          profile_manifest_id: `p-${i}`,
        });
        const out = await admissions.admitProfile(
          signEnvelope(body, [victim]),
          t.ctx,
          intent(`${t.key}:p${i}`),
        );
        expect(out.outcome).toBe('ADMITTED');
        digests.push(manifestDigest(body));
      }
      return digests;
    }
    function widen(
      t: ReturnType<typeof freshTarget>,
      digest: string,
      from: TransitionRequest['from'],
      to: TransitionRequest['to'],
      id: string,
      version: number,
    ): TransitionRequest {
      return {
        target_key: t.key,
        manifest_digest: digest,
        from,
        to,
        expected_row_version: version,
        intent_id: id,
        request_id: `r-${id}`,
        actor_ref: 'race-owner',
        owner_receipt: ownerReceipt(
          root,
          {
            target_key: t.key,
            manifest_digest: digest,
            from,
            to,
            intent_id: id,
          },
          RECEIPT_WINDOW,
        ),
      };
    }
    const fence = async (key: string) =>
      (
        await pool.query<{ g: string }>(
          'SELECT generation::text AS g FROM public.release_authority_fences WHERE target_key = $1',
          [key],
        )
      ).rows[0]?.g;
    const state = async (digest: string) =>
      (
        await pool.query<{ s: string }>(
          'SELECT state AS s FROM public.release_authority_activations WHERE manifest_digest = $1',
          [digest],
        )
      ).rows[0]?.s;

    it('two or more concurrent transitions of one activation: exactly one wins and the fence steps once', async () => {
      const t = freshTarget();
      const [p1] = await admit(t, 1);
      const before = Number(await fence(t.key));
      const results = await Promise.all(
        Array.from({ length: 4 }, (_, i) =>
          store.transition(
            widen(t, p1, 'DISABLED', 'STAGED', `${t.key}:same-${i}`, 1),
            policy,
          ),
        ),
      );
      expect(results.filter((r) => r.outcome === 'COMMITTED')).toHaveLength(1);
      expect(
        results
          .filter((r) => r.outcome !== 'COMMITTED')
          .every((r) => r.outcome === 'REFUSED' && r.code === 'CAS_CONFLICT'),
      ).toBe(true);
      expect(Number(await fence(t.key))).toBe(before + 1);
      expect(await state(p1)).toBe('STAGED');
    });

    it('concurrent transitions of different activations on one target commit only at strictly increasing fence generations', async () => {
      const t = freshTarget();
      const profiles = await admit(t, 4);
      const before = Number(await fence(t.key));
      const results = await Promise.all(
        profiles.map((d, i) =>
          store.transition(
            widen(t, d, 'DISABLED', 'STAGED', `${t.key}:many-${i}`, 1),
            policy,
          ),
        ),
      );
      const committed = results.flatMap((r) =>
        r.outcome === 'COMMITTED' ? [Number(r.generation)] : [],
      );
      expect(committed.length).toBeGreaterThanOrEqual(1);
      expect(new Set(committed).size).toBe(committed.length);
      expect([...committed].sort((a, b) => a - b)).toEqual(
        committed.map((_, i) => before + 1 + i),
      );
      expect(Number(await fence(t.key))).toBe(before + committed.length);
      const { rows } = await pool.query<{ g: string }>(
        `SELECT generation::text AS g FROM public.release_authority_audit WHERE target_key = $1 AND action = 'TRANSITION' ORDER BY generation`,
        [t.key],
      );
      expect(rows.map((r) => Number(r.g))).toEqual(
        committed.map((_, i) => before + 1 + i),
      );
    });

    it('concurrent admission of the same intent has exactly one durable effect', async () => {
      const t = freshTarget();
      const bytes = signEnvelope(t.artifact, [victim]);
      const same = intent(`${t.key}:same-admission`);
      const results = await Promise.all(
        Array.from({ length: 4 }, () =>
          admissions.admitArtifact(bytes, t.ctx, same),
        ),
      );
      expect(results.filter((r) => r.outcome === 'ADMITTED')).toHaveLength(1);
      const { rows } = await pool.query<{ n: string; e: string }>(
        `SELECT count(*)::text AS n, min(effect_id::text) AS e FROM public.release_authority_audit WHERE intent_id = $1`,
        [same.intent_id],
      );
      expect(rows[0].n).toBe('1');
      expect(
        (
          await pool.query(
            'SELECT 1 FROM public.release_authority_manifests WHERE manifest_digest = $1',
            [t.ART],
          )
        ).rowCount,
      ).toBe(1);
      expect(await admissions.admitArtifact(bytes, t.ctx, same)).toEqual({
        outcome: 'REPLAYED',
        manifest_digest: t.ART,
        effect_id: rows[0].e,
      });
    });

    function revocation(
      t: ReturnType<typeof freshTarget>,
      expected: number,
      idempotency: string,
    ) {
      return signEnvelope(
        {
          schema: KEY_REVOCATION_SCHEMA,
          revoked_key_id: victim.key_id,
          reason: 'COMPROMISED',
          target_key: t.key,
          expected_fence: expected,
          idempotency_key: idempotency,
        },
        [root],
      );
    }
    /** A client retries a rolled-back revocation with a fresh fence read; the same document replays. */
    async function revokeUntilDecided(
      t: ReturnType<typeof freshTarget>,
      idempotency: string,
    ) {
      for (let attempt = 0; attempt < 10; attempt += 1) {
        const out = await control.revokeKey(
          revocation(t, Number(await fence(t.key)), idempotency),
          t.ctx,
          'race-operator',
        );
        if (!(
          out.outcome === 'REFUSED' &&
          (out.code === 'CAS_CONFLICT' || out.code === 'FENCE_STALE')
        ))
          return out;
      }
      throw new Error('revocation never decided');
    }

    it.each([0, 1, 2, 3, 4])(
      'a key revocation racing an activation never leaves the revoked key ENABLED (round %i)',
      async () => {
        const t = freshTarget();
        const [p1] = await admit(t, 1);
        expect(
          (
            await store.transition(
              widen(t, p1, 'DISABLED', 'STAGED', `${t.key}:stage`, 1),
              policy,
            )
          ).outcome,
        ).toBe('COMMITTED');
        const [activation, revoked] = await Promise.all([
          store.transition(
            widen(t, p1, 'STAGED', 'ENABLED', `${t.key}:enable`, 2),
            policy,
          ),
          revokeUntilDecided(t, `${t.key}:revoke`),
        ]);
        expect(revoked.outcome).toBe('COMMITTED');
        expect(['COMMITTED', 'REFUSED']).toContain(activation.outcome);
        expect(await state(p1)).toBe('REVOKED');
        const { rows } = await pool.query<{ k: string }>(
          'SELECT key_id AS k FROM public.release_authority_key_revocations WHERE target_key = $1',
          [t.key],
        );
        expect(rows).toEqual([{ k: victim.key_id }]);
      },
    );

    it('after revocation the database refuses re-admission and re-staging of a dependent, and the same document replays', async () => {
      const t = freshTarget();
      const [p1, p2] = await admit(t, 2);
      const doc = revocation(t, Number(await fence(t.key)), `${t.key}:revoke`);
      const first = await control.revokeKey(doc, t.ctx, 'race-operator');
      expect(first).toMatchObject({
        outcome: 'COMMITTED',
        revoked_artifacts: [t.ART],
      });
      expect(await control.revokeKey(doc, t.ctx, 'race-operator')).toEqual({
        ...first,
        outcome: 'REPLAYED',
      });
      expect([await state(p1), await state(p2)]).toEqual([
        'REVOKED',
        'REVOKED',
      ]);
      // Revoked is terminal: no transition, and no direct row write, can stage it again.
      expect(
        await store.transition(
          widen(t, p1, 'REVOKED', 'STAGED', `${t.key}:restage`, 2),
          policy,
        ),
      ).toEqual({ outcome: 'REFUSED', code: 'TERMINAL_STATE' });
      const next = testProfileBody(t.ART, {
        target: t.target,
        sequence: 3,
        predecessor_digest: p2,
        profile_manifest_id: 'p-3',
      });
      const readmit = await admissions.admitProfile(
        signEnvelope(next, [victim]),
        t.ctx,
        intent(`${t.key}:p3`),
      );
      expect(readmit).toEqual({
        outcome: 'REFUSED',
        findings: ['KEY_REVOKED'],
      });
      expect(
        (
          await pool.query(
            'SELECT 1 FROM public.release_authority_manifests WHERE manifest_digest = $1',
            [manifestDigest(next)],
          )
        ).rowCount,
      ).toBe(0);
      await expect(
        pool.query(
          `UPDATE public.release_authority_activations SET state = 'STAGED' WHERE manifest_digest = $1`,
          [p1],
        ),
      ).rejects.toThrow(/release_authority/);
    });
    const TENANT_A = '20000000-0000-4000-8000-00000000000a';
    const TENANT_B = '20000000-0000-4000-8000-00000000000b';
    const members = (...tenants: string[]) =>
      canonicalJson(
        [...tenants].sort().map((t) => ({ school_id: null, tenant_id: t })),
      );
    function cohortDoc(
      t: ReturnType<typeof freshTarget>,
      expected: number,
      m: string,
      signers = [root],
    ) {
      return signEnvelope(
        {
          schema: COHORT_CHANGE_SCHEMA,
          target_key: t.key,
          cohort_id: 'pilot',
          expected_revision: expected,
          new_revision: expected + 1,
          membership_digest: sha256Digest(m),
        },
        signers,
      );
    }
    /** An ENABLED PUBLICATION baseline (the three) and a STAGED two-operation pilot cohort profile (revision 1). */
    async function cohortTarget() {
      const t = freshTarget(true);
      if (!t.response) throw new Error('response fixture is required');
      await pool.query(
        `INSERT INTO public.tenants (id) VALUES ($1), ($2) ON CONFLICT DO NOTHING`,
        [TENANT_A, TENANT_B],
      );
      expect(
        (
          await admissions.admitArtifact(
            signEnvelope(t.artifact, [victim]),
            t.ctx,
            intent(`${t.key}:art`),
          )
        ).outcome,
      ).toBe('ADMITTED');
      // T1: the baseline is the target's PUBLICATION(target key) manifest;
      // T3 (ii): it and the pilot cohort both list sign-in, refresh, logout.
      const baseline = t.response.body;
      // The pilot serves two business operations (TEST_OPS[0] and [1]).
      const pilot = withPrePrincipalOps(
        testProfileBody(t.ART, {
          target: t.target,
          sequence: 2,
          predecessor_digest: manifestDigest(baseline),
          profile_manifest_id: 'pilot',
          cohort: { cohort_id: 'pilot', revision: 1 },
        }),
      );
      const contracts = [
        t.response.contract,
        withPrePrincipalContract(testProfileContract()),
      ];
      for (const [i, body] of [baseline, pilot].entries())
        expect(
          await admissions.admitProfile(
            signEnvelope(body, [victim]),
            {
              ...t.ctx,
              profile_contract: {
                ...contracts[i],
                artifact_manifest_digest: t.ART,
              },
            },
            intent(`${t.key}:profile-${i}`),
          ),
        ).toMatchObject({ outcome: 'ADMITTED' });
      const [b, p] = [manifestDigest(baseline), manifestDigest(pilot)];
      expect(
        (
          await store.transition(
            widen(t, b, 'DISABLED', 'STAGED', `${t.key}:b1`, 1),
            policy,
          )
        ).outcome,
      ).toBe('COMMITTED');
      expect(
        (
          await store.transition(
            widen(t, b, 'STAGED', 'ENABLED', `${t.key}:b2`, 2),
            policy,
            contracts[0],
          )
        ).outcome,
      ).toBe('COMMITTED');
      expect(
        (
          await store.transition(
            widen(t, p, 'DISABLED', 'STAGED', `${t.key}:p1`, 1),
            policy,
          )
        ).outcome,
      ).toBe('COMMITTED');
      return { ...t, pilot };
    }

    const assignmentRows = async (key: string) =>
      (
        await pool.query<{ c: string | null; r: number; g: string }>(
          `SELECT cohort_id AS c, revision AS r, generation::text AS g FROM public.release_authority_cohort_assignments WHERE target_key = $1 ORDER BY generation`,
          [key],
        )
      ).rows;

    it('adding a tenant to the pilot widens its effective authority (D-CP-5): an online owner key is refused with no write, root commits, and a removal stays a root act', async () => {
      const t = await cohortTarget();
      const g = Number(await fence(t.key));
      expect(
        await control.changeCohort(
          cohortDoc(t, 0, members(TENANT_A), [online]),
          members(TENANT_A),
          t.ctx,
          'race-operator',
        ),
      ).toMatchObject({ outcome: 'REFUSED', code: 'ROOT_SIGNATURE_REQUIRED' });
      expect(Number(await fence(t.key))).toBe(g);
      expect(await assignmentRows(t.key)).toEqual([]);
      const add = await control.changeCohort(
        cohortDoc(t, 0, members(TENANT_A)),
        members(TENANT_A),
        t.ctx,
        'race-operator',
      );
      expect(add).toMatchObject({
        outcome: 'COMMITTED',
        classification: 'WIDENING',
        revision: 1,
        generation: BigInt(g + 1),
      });
      expect(await assignmentRows(t.key)).toEqual([
        { c: 'pilot', r: 1, g: String(g + 1) },
      ]);
      expect(
        await control.changeCohort(
          cohortDoc(t, 1, members(), [online]),
          members(),
          t.ctx,
          'race-operator',
        ),
      ).toMatchObject({ outcome: 'REFUSED', code: 'ROOT_SIGNATURE_REQUIRED' });
      expect(
        await control.changeCohort(
          cohortDoc(t, 1, members()),
          members(),
          t.ctx,
          'race-operator',
        ),
      ).toMatchObject({
        outcome: 'COMMITTED',
        classification: 'NARROWING_OR_EQUAL',
        revision: 2,
      });
      expect(Number(await fence(t.key))).toBe(g + 2);
    });

    it('a staged replacement that removes an operation from the pilot narrows: the online owner key commits the revision step', async () => {
      const t = await cohortTarget();
      const g = Number(await fence(t.key));
      expect(
        await control.changeCohort(
          cohortDoc(t, 0, members(TENANT_A)),
          members(TENANT_A),
          t.ctx,
          'race-operator',
        ),
      ).toMatchObject({ outcome: 'COMMITTED', classification: 'WIDENING' });
      // Revision 2 of the pilot keeps TENANT_A as a member; until a revision-2
      // profile is staged, TENANT_A is served by the baseline only.
      expect(
        await control.changeCohort(
          cohortDoc(t, 1, members(TENANT_A), [online]),
          members(TENANT_A),
          t.ctx,
          'race-operator',
        ),
      ).toMatchObject({
        outcome: 'COMMITTED',
        classification: 'NARROWING_OR_EQUAL',
        revision: 2,
        generation: BigInt(g + 2),
      });
      expect((await assignmentRows(t.key)).at(-1)).toEqual({
        c: 'pilot',
        r: 2,
        g: String(g + 2),
      });
      // The replacement lists TEST_OPS[0] only: one operation fewer.
      const p = manifestDigest(t.pilot);
      const replacement = withPrePrincipalOps(
        testProfileBody(t.ART, {
          target: t.target,
          sequence: 3,
          predecessor_digest: p,
          profile_manifest_id: 'pilot-r2',
          cohort: { cohort_id: 'pilot', revision: 2 },
          enabled_operations: [TEST_OPS[0]],
          dependencies: {},
          credential_channels: { [TEST_OPS[0]]: ['BFF_SESSION'] },
          evidence_bindings: testProfileContract()
            .bindings.slice(0, 1)
            .map((b) => ({ ...b })),
        }),
      );
      expect(
        await admissions.admitProfile(
          signEnvelope(replacement, [victim]),
          {
            ...t.ctx,
            profile_contract: {
              ...withPrePrincipalContract(testProfileContract()),
              artifact_manifest_digest: t.ART,
            },
          },
          intent(`${t.key}:profile-r2`),
        ),
      ).toMatchObject({ outcome: 'ADMITTED' });
      const r2 = manifestDigest(replacement);
      expect(
        (
          await store.transition(
            {
              ...widen(t, p, 'STAGED', 'DISABLED', `${t.key}:p-off`, 2),
              owner_receipt: null,
            },
            policy,
          )
        ).outcome,
      ).toBe('COMMITTED');
      expect(
        (
          await store.transition(
            widen(t, r2, 'DISABLED', 'STAGED', `${t.key}:r2`, 1),
            policy,
          )
        ).outcome,
      ).toBe('COMMITTED');
      expect([await state(p), await state(r2)]).toEqual(['DISABLED', 'STAGED']);
    });

    it('two concurrent cohort changes from the same expected revision: exactly one commits and the fence steps once', async () => {
      const t = await cohortTarget();
      const g = Number(await fence(t.key));
      const results = await Promise.all([
        control.changeCohort(
          cohortDoc(t, 0, members(TENANT_A)),
          members(TENANT_A),
          t.ctx,
          'race-operator',
        ),
        control.changeCohort(
          cohortDoc(t, 0, members(TENANT_B)),
          members(TENANT_B),
          t.ctx,
          'race-operator',
        ),
        control.changeCohort(
          cohortDoc(t, 0, members(TENANT_A, TENANT_B)),
          members(TENANT_A, TENANT_B),
          t.ctx,
          'race-operator',
        ),
      ]);
      expect(results.filter((r) => r.outcome === 'COMMITTED')).toHaveLength(1);
      expect(
        results
          .filter((r) => r.outcome !== 'COMMITTED')
          .every(
            (r) =>
              r.outcome === 'REFUSED' &&
              ['CAS_CONFLICT', 'REVISION_STALE'].includes(r.code),
          ),
      ).toBe(true);
      expect(
        (
          await pool.query(
            'SELECT 1 FROM public.release_authority_cohort_revisions WHERE target_key = $1',
            [t.key],
          )
        ).rowCount,
      ).toBe(1);
      expect(Number(await fence(t.key))).toBe(g + 1);
      // The database itself refuses a revision that is not exactly the next one.
      await expect(
        pool.query(
          `INSERT INTO public.release_authority_cohort_revisions (target_key, cohort_id, revision, membership_digest, document_digest,
      document_bytes, signer_key_ids, classification, idempotency_key, actor_ref, effect_id, generation)
      VALUES ($1, 'pilot', 3, $2, $2, '{}', ARRAY['k'], 'WIDENING', 'direct', 'x', gen_random_uuid(), 1)`,
          [t.key, sha256Digest('x')],
        ),
      ).rejects.toThrow(/release_authority/);
    });
  },
);
