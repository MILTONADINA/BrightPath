import { randomUUID } from 'node:crypto';
import { Logger } from '@nestjs/common';
import {
  ADMIN,
  FOREIGN,
  OTHER,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
} from '../approver-grants/approver-grants.spec-helper';
import { ErrorCode } from '../common/errors/error-codes';
import {
  BYSTANDER,
  publication,
  schoolWorld,
  sessionOf,
} from './admissions-named-publication.spec-helper';
import type { World } from './admissions-dependent.spec-helper';
import { command } from './admissions-policy-publication.spec-helper';
import type { AdmissionPublication } from './admissions-policy-publication-input.helper';

// FR-022, FR-023 (J118, J119, J120): who may author, which record counts, what a
// stranger learns, and which nomination a publication may rest on.

const AUTHOR = OTHER;
const APPROVER = PERSON;
const actor = { tenantId: TENANT, userId: APPROVER };
const NOT_FOUND = { code: ErrorCode.RESOURCE_NOT_FOUND };
const refusal = (code: string) => ({ response: { code } });
const values = { ...command('EXPIRY'), intent_id: 'authored-1' };

beforeEach(() => {
  jest.spyOn(Logger, 'warn').mockImplementation(() => undefined);
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterEach(() => jest.restoreAllMocks());

async function approverPublishes(w: World, dto: AdmissionPublication) {
  const approver = await w.as(APPROVER);
  return approver.publisher.publish(actor, dto);
}

function setRole(w: World, userId: string, role: string) {
  for (const row of w.approvers.db.user_roles.rows)
    if (row.user_id === userId) row.role = role;
}

/** APPROVER is named for expiry; no authorship record exists yet. */
async function named() {
  const w = await schoolWorld();
  const grantId = await w.name(APPROVER, 'EXPIRY');
  return { w, grantId, dto: publication('EXPIRY', grantId) };
}

/** As named(), and AUTHOR (named too) recorded the values. */
async function recorded() {
  const world = await named();
  await world.w.name(AUTHOR, 'EXPIRY');
  await (await world.w.as(AUTHOR)).authorship.record(values);
  return world;
}

/** A stored row the services themselves would never write. */
function seedAuthorship(w: World, overrides: Record<string, unknown>) {
  w.tables.admission_publication_authorships.push({
    id: randomUUID(),
    tenant_id: TENANT,
    organization_id: SCHOOL,
    kind: 'EXPIRY',
    content: { deadline_policy_ref: 'deadline-1' },
    authored_by: AUTHOR,
    intent_id: 'seeded-1',
    ...overrides,
  });
}

describe('author authority: only a school-named person (FR-023)', () => {
  it.each([
    'teacher',
    'principal',
    'platform_admin',
    'vendor',
    'driver',
    'security',
    'store_keeper',
  ])(
    'refuses a member the school has not named, although the role label is %s',
    async (role) => {
      const { w } = await named();
      setRole(w, AUTHOR, role);
      const author = await w.as(AUTHOR);
      await expect(author.authorship.record(values)).rejects.toMatchObject(
        refusal('APPROVER_NOT_NAMED'),
      );
      expect(w.tables.admission_publication_authorships).toHaveLength(0);
    },
  );

  it('accepts a school-named author whatever the role label says', async () => {
    const { w } = await named();
    await w.name(AUTHOR, 'EXPIRY');
    setRole(w, AUTHOR, 'not_a_role');
    const author = await w.as(AUTHOR);
    await expect(author.authorship.record(values)).resolves.toMatchObject({
      authored_by: AUTHOR,
    });
  });

  it('refuses a named person who is no longer active', async () => {
    const { w } = await named();
    await w.name(AUTHOR, 'EXPIRY');
    for (const row of w.approvers.db.profiles.rows)
      if (row.id === AUTHOR) row.status = 'suspended';
    const author = await w.as(AUTHOR);
    await expect(author.authorship.record(values)).rejects.toMatchObject(
      refusal('APPROVER_NOT_NAMED'),
    );
    expect(w.tables.admission_publication_authorships).toHaveLength(0);
  });

  it('refuses a person named for another family', async () => {
    const w = await schoolWorld();
    await w.name(AUTHOR, 'OFFER_TERMS');
    const author = await w.as(AUTHOR);
    await expect(author.authorship.record(values)).rejects.toMatchObject(
      refusal('APPROVER_NOT_NAMED_YET'),
    );
  });

  it('records nothing when the school row lock finds no school', async () => {
    const { w } = await named();
    await w.name(AUTHOR, 'EXPIRY');
    w.controls.schoolFound = false;
    const author = await w.as(AUTHOR);
    await expect(author.authorship.record(values)).rejects.toMatchObject(
      NOT_FOUND,
    );
    expect(w.tables.admission_publication_authorships).toHaveLength(0);
  });

  it('locks exactly the school of the authenticated tenant to record and to publish', async () => {
    const { w, dto } = await recorded();
    await approverPublishes(w, dto);
    const exact = {
      statement: expect.stringMatching(
        /WHERE tenant_id = \?::uuid AND id = \?::uuid/,
      ),
      values: [TENANT, SCHOOL],
    };
    expect(w.locks).toEqual([exact, exact]);
  });
});

describe('which record counts at publication (FR-023, FR-018)', () => {
  it.each([
    ['made only for a sibling school', { organization_id: SIBLING }],
    ['of another tenant', { tenant_id: FOREIGN }],
    ['of another kind with the same values', { kind: 'OFFER_TERMS' }],
  ])('does not count a record %s', async (_name, overrides) => {
    const { w, dto } = await named();
    seedAuthorship(w, overrides);
    await expect(approverPublishes(w, dto)).rejects.toMatchObject(
      refusal('APPROVER_WORK_AUTHOR_UNKNOWN'),
    );
    expect(w.published()).toBe(0);
  });

  it('refuses the publisher who recorded the values after a colleague did', async () => {
    const { w, dto } = await recorded();
    await (
      await w.as(APPROVER)
    ).authorship.record({ ...values, intent_id: 'authored-2' });
    await expect(approverPublishes(w, dto)).rejects.toMatchObject(
      refusal('APPROVER_OWN_WORK'),
    );
    expect(w.published()).toBe(0);
  });

  const purposes = (order: string[], grantId: string) => {
    const dto = publication('EVIDENCE_CRITERIA', grantId);
    if (dto.kind !== 'EVIDENCE_CRITERIA') throw new Error('fixture kind');
    return { ...dto, allowed_evidence_purposes: order };
  };
  async function criteria() {
    const w = await schoolWorld();
    const grantId = await w.name(APPROVER, 'EVIDENCE_CRITERIA');
    await w.name(AUTHOR, 'EVIDENCE_CRITERIA');
    const record = async (userId: string, order: string[]) =>
      (await w.as(userId)).authorship.record({
        ...purposes(order, grantId),
        intent_id: `authored-by-${userId}`,
      });
    return { w, grantId, record };
  }

  it('treats the evidence purposes as a set when looking for own work', async () => {
    const { w, grantId, record } = await criteria();
    await record(APPROVER, ['eligibility', 'identity']);
    await record(AUTHOR, ['identity', 'eligibility']);
    await expect(
      approverPublishes(w, purposes(['identity', 'eligibility'], grantId)),
    ).rejects.toMatchObject(refusal('APPROVER_OWN_WORK'));
    expect(w.published()).toBe(0);
  });

  it('publishes purposes a colleague recorded in another order', async () => {
    const { w, grantId, record } = await criteria();
    await record(AUTHOR, ['eligibility', 'identity']);
    await expect(
      approverPublishes(w, purposes(['identity', 'eligibility'], grantId)),
    ).resolves.toMatchObject({ version: 1 });
  });
});

describe('an authorship intent is replayed only in its own scope (FR-023)', () => {
  it.each([
    ['another tenant', { tenant_id: FOREIGN }],
    ['a sibling school', { organization_id: SIBLING }],
  ])('does not replay an intent recorded for %s', async (_name, overrides) => {
    const { w } = await named();
    await w.name(AUTHOR, 'EXPIRY');
    seedAuthorship(w, {
      ...overrides,
      intent_id: values.intent_id,
      content: { deadline_policy_ref: 'someone-elses' },
    });
    const author = await w.as(AUTHOR);
    await expect(author.authorship.record(values)).resolves.toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      authored_by: AUTHOR,
    });
    expect(w.tables.admission_publication_authorships).toHaveLength(2);
  });
});

describe('a non-member of the school learns nothing about it (FR-022)', () => {
  it.each([false, true])(
    'answers not-found for a sibling school (approver named there: %s)',
    async (someoneNamed) => {
      const { w, dto } = await recorded();
      if (someoneNamed) {
        w.approvers.db.user_roles.rows.push({
          id: randomUUID(),
          user_id: BYSTANDER,
          tenant_id: TENANT,
          organization_id: SIBLING,
        });
        w.approvers.nominated({
          organization_id: SIBLING,
          principal_id: BYSTANDER,
          granted_by: ADMIN,
          operations: ['school.named_approver.admissions.expiry'],
        });
      }
      await expect(
        approverPublishes(w, { ...dto, organization_id: SIBLING }),
      ).rejects.toMatchObject(NOT_FOUND);
      const author = await w.as(AUTHOR);
      await expect(
        author.authorship.record({ ...values, organization_id: SIBLING }),
      ).rejects.toMatchObject(NOT_FOUND);
      expect(w.published()).toBe(0);
    },
  );

  it('does not count a membership of the school held in another tenant', async () => {
    const { w } = await named();
    await w.name(AUTHOR, 'EXPIRY');
    for (const row of w.approvers.db.user_roles.rows)
      if (row.user_id === AUTHOR) row.tenant_id = FOREIGN;
    const author = await w.as(AUTHOR);
    await expect(author.authorship.record(values)).rejects.toMatchObject(
      NOT_FOUND,
    );
  });
});

describe('publication needs a fresh re-authentication (FR-022)', () => {
  const stale = new Date(Date.now() - 60 * 60 * 1000);
  it.each([
    ['there is none', null],
    ['it is stale', { authenticated_at: stale }],
    ['it belongs to another session', { session_id: 'another-session' }],
    ['it belongs to another tenant', { tenant_id: FOREIGN }],
    ['it belongs to another person', { user_id: AUTHOR }],
  ])('refuses when %s', async (_name, change) => {
    const { w, dto } = await recorded();
    const proof = w.proofs.find(
      (row) => row.session_id === sessionOf(APPROVER),
    );
    if (!proof) throw new Error('fixture proof');
    if (change) Object.assign(proof, change);
    else w.proofs.splice(w.proofs.indexOf(proof), 1);
    await expect(approverPublishes(w, dto)).rejects.toMatchObject({
      code: ErrorCode.AUTH_MFA_REQUIRED,
    });
    expect(w.published()).toBe(0);
  });

  it('refuses a request that carries no session', async () => {
    const { w, dto } = await recorded();
    const approver = await w.as(APPROVER, { sessionId: undefined });
    await expect(approver.publisher.publish(actor, dto)).rejects.toMatchObject({
      code: ErrorCode.AUTH_MFA_REQUIRED,
    });
    expect(w.published()).toBe(0);
  });

  it("does not take the caller's word for it", async () => {
    const { w, dto } = await recorded();
    w.proofs.length = 0;
    const approver = await w.as(APPROVER);
    await expect(
      approver.publisher.publish({ ...actor, mfaVerified: true }, dto),
    ).rejects.toMatchObject({ code: ErrorCode.AUTH_MFA_REQUIRED });
  });
});

describe('the nomination a publication names (FR-022)', () => {
  /** A second row for the same person and family, changed in one predicate. */
  async function twin(overrides: Record<string, unknown>) {
    const world = await recorded();
    const { access_grants, access_grant_events } = world.w.approvers.db;
    const original = access_grants.rows.find((row) => row.id === world.grantId);
    if (!original) throw new Error('fixture grant');
    const id = randomUUID();
    access_grants.rows.push({ ...original, id, ...overrides });
    access_grant_events.rows.push({
      id: randomUUID(),
      tenant_id: TENANT,
      organization_id: SCHOOL,
      grant_id: id,
      kind: 'ISSUED',
      actor_id: original.granted_by,
    });
    return { w: world.w, dto: { ...world.dto, grant_id: id } };
  }

  it('accepts an identical second row, so each refusal below is its own', async () => {
    const { w, dto } = await twin({});
    await expect(approverPublishes(w, dto)).resolves.toMatchObject({
      version: 1,
    });
  });

  it.each([
    ['is delegable', { delegable: true }],
    ['has ended', { effective_to: new Date('2026-12-21T00:00:00.000Z') }],
    [
      'has not started',
      { effective_from: new Date('2026-12-23T00:00:00.000Z') },
    ],
    ['is not active', { status: 'SUPERSEDED' }],
    ['carries a role', { role: 'principal' }],
  ])('refuses one that %s', async (_name, overrides) => {
    const { w, dto } = await twin(overrides);
    await expect(approverPublishes(w, dto)).rejects.toMatchObject(NOT_FOUND);
    expect(w.published()).toBe(0);
  });
});
