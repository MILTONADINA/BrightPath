/**
 * Feature 24 FR-008 (AC1 of the locale-variants finish): the owner has signed no
 * applicability cell of the jurisdiction profile and legal hold requirements,
 * so each of their seven operations is refused in every runtime, over real
 * HTTP and the real guard chain, for a person who holds the signed roster duty
 * or the school's stored nomination. No fixture is supplied here.
 */
import { randomUUID } from 'node:crypto';
import { RELEASE_OPERATION_DISABLED_BODY } from './locale-policy-admission.guard';
import { holdSchools } from './locale-policy-hold-schools.spec-helper';
import {
  LOCALE_POLICY_APPLICABILITY,
  LOCALE_POLICY_OPERATIONS,
} from './locale-policy-operations.catalogue';
import { operatorWorld } from './locale-policy-operator-world.spec-helper';
import { UNSIGNED_CONTROL_REQUIREMENTS } from './locale-policy-signed-cells.spec-helper';

jest.setTimeout(600_000);

const PROFILES = '/platform/jurisdiction-profiles';
const HOLDS = '/privacy/legal-holds';

describe('feature 24 unsigned cells: the seven operations are refused', () => {
  let w: Awaited<ReturnType<typeof operatorWorld>>;
  const saved = { ...process.env };

  beforeAll(async () => {
    w = await operatorWorld();
  });
  afterAll(() => w?.stop());
  afterEach(() => (process.env = { ...saved }));

  it('no cell of the two requirement ids is APPLIES', () => {
    for (const id of UNSIGNED_CONTROL_REQUIREMENTS)
      expect([
        ...new Set(Object.values(LOCALE_POLICY_APPLICABILITY[id])),
      ]).toEqual(['PENDING']);
    expect(
      LOCALE_POLICY_OPERATIONS.filter((op) =>
        (UNSIGNED_CONTROL_REQUIREMENTS as readonly string[]).includes(
          op.requirement,
        ),
      ),
    ).toHaveLength(7);
  });

  it.each(['development', 'test', 'production'])(
    'NODE_ENV=%s refuses the duty holder and the named person, writing nothing',
    async (NODE_ENV) => {
      const school = await w.db.seedSchool();
      const named = await holdSchools(() => w).person(school, true);
      const id = randomUUID();
      const q = `?organization_id=${school.organizationId}`;
      const post = (path: string, body: Record<string, unknown>) => {
        const intent_id = `intent-${randomUUID()}`;
        return w
          .http()
          .post(path)
          .set('Idempotency-Key', intent_id)
          .send({ intent_id, ...body });
      };
      process.env.NODE_ENV = NODE_ENV;

      w.as(w.drafter);
      const calls = [
        // LOCALE_JURISDICTION_DRAFT, _PUBLISH and _VERSION_READ
        post(`${PROFILES}/drafts`, {
          tenant_id: school.tenantId,
          country_code: 'ZZ',
          matrix_version: 'test-1',
          rights_deadline_policy_ref: 'test-matrix#rights',
          retention_policy_ref: 'test-matrix#retention',
          effective_from: '2026-01-01T00:00:00.000Z',
          reason: 'synthetic test record',
          supplied_by: 'synthetic counsel',
        }),
        post(`${PROFILES}/drafts/${id}/publish`, {
          tenant_id: school.tenantId,
          decision_ref: 'DEC-test',
        }),
        w.http().get(`${PROFILES}/tenants`),
        w.http().get(`${PROFILES}/drafts?tenant_id=${school.tenantId}`),
        w.http().get(`${PROFILES}?tenant_id=${school.tenantId}`),
      ];
      const platform = await Promise.all(calls);
      w.as(named, { tenant_id: school.tenantId });
      // PRIVACY_HOLD_DRAFT, _PUBLISH, _LIFT and _READ
      const own = await Promise.all([
        post(`${HOLDS}/drafts`, {
          organization_id: school.organizationId,
          subject_ref: randomUUID(),
          ground: 'synthetic ground',
          authority: 'synthetic authority',
          reason: 'synthetic test record',
        }),
        post(`${HOLDS}/drafts/${id}/publish${q}`, {}),
        post(`${HOLDS}/${id}/lift${q}`, {
          reason: 'synthetic lift',
          evidence_ref: 'evidence-test',
        }),
        w.http().get(`${HOLDS}${q}`),
        w.http().get(`${HOLDS}/drafts${q}`),
        w.http().get(`${HOLDS}/people${q}&kind=learner`),
      ]);

      for (const res of [...platform, ...own])
        expect([res.status, res.body.code]).toEqual([
          404,
          RELEASE_OPERATION_DISABLED_BODY.code,
        ]);
      const [written] = await w.db.sql<{ n: number }>(
        `SELECT (SELECT count(*) FROM public.jurisdiction_profile_drafts)
              + (SELECT count(*) FROM public.privacy_legal_hold_drafts) AS n`,
      );
      expect(Number(written.n)).toBe(0);
    },
  );
});
