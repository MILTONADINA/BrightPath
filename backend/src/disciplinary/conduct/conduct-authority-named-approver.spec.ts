/**
 * Feature 60 FR-022: the school-named approver is the only authority for the
 * six grant and assignment steps, and nobody acts on themselves.
 */
import { Logger } from '@nestjs/common';
import {
  actor,
  ACTOR,
  dto,
  KINDS,
  nominationFor,
  POLICY,
  prepare,
  SCHOOL,
  seedNomination,
  TENANT,
  uid,
  world,
  type Kind,
} from './conduct-authority-db.spec-helper';

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => jest.restoreAllMocks());

const writes = (w: ReturnType<typeof world>) =>
  ['conduct_authority_events', 'audit_logs', 'conduct_purpose_withdrawals'].map(
    (table) => w.db.rows(table).length,
  );
const familyOf = (kind: Kind) =>
  kind.startsWith('purpose.')
    ? 'conduct.purpose_grants'
    : kind.startsWith('safety.')
      ? 'conduct.safety_appointments'
      : 'conduct.retention_appointments';
function nomination(w: ReturnType<typeof prepare>) {
  const row = w.db
    .rows('access_grants')
    .find((r) => r.id === w.input.authority_grant_id);
  if (!row) throw new Error('nomination not seeded');
  return row;
}

describe.each(KINDS)('FR-022 %s', (kind) => {
  it('refuses a conduct.* operation grant that is not a school nomination', async () => {
    const w = prepare(kind);
    w.db.tables.access_grants = [];
    w.db.seed('access_grants', {
      id: nominationFor(kind),
      tenant_id: TENANT,
      organization_id: SCHOOL,
      principal_id: ACTOR,
      scope_kind: 'SCHOOL',
      role: null,
      status: 'ACTIVE',
      delegable: false,
      operations: [`conduct.${kind}`],
      purposes: [
        'witness',
        'conduct_safety_authority',
        'conduct_retention_operator',
      ].map((target) => `conduct:${POLICY}:${target}`),
      forbidden_purposes: [],
      version: 1,
      effective_from: new Date(0),
      effective_to: null,
      granted_by: uid(7),
      mfa_condition: 'NONE',
    });
    await expect(w.run()).rejects.toMatchObject({
      status: 403,
      response: { code: 'APPROVER_NOT_NAMED_YET' },
    });
    expect(writes(w)).toEqual([0, 0, 0]);
  });

  it('says the person is not named when somebody else is', async () => {
    const w = prepare(kind);
    nomination(w).principal_id = uid(4);
    await expect(w.run()).rejects.toMatchObject({
      status: 403,
      response: { code: 'APPROVER_NOT_NAMED' },
    });
    expect(writes(w)).toEqual([0, 0, 0]);
  });

  it("does not accept another family's nomination", async () => {
    const w = prepare(kind);
    w.db.tables.access_grants = w.db
      .rows('access_grants')
      .filter((r) => r.id !== nominationFor(kind));
    const other = w.db.rows('access_grants')[0];
    await expect(
      w.run(actor, { ...w.input, authority_grant_id: String(other.id) }),
    ).rejects.toMatchObject({
      status: 403,
      response: { code: 'APPROVER_NOT_NAMED_YET' },
    });
    expect(writes(w)).toEqual([0, 0, 0]);
  });

  it('refuses a named person who has left the school', async () => {
    const w = prepare(kind);
    w.db.tables.user_roles = w.db
      .rows('user_roles')
      .filter((r) => r.user_id !== ACTOR);
    await expect(w.run()).rejects.toMatchObject({ status: 403 });
    expect(writes(w)).toEqual([0, 0, 0]);
  });

  it("pins the actor's own nomination row, not another row of theirs", async () => {
    const w = prepare(kind);
    const second = seedNomination(w.db, familyOf(kind), {
      principal_id: uid(4),
    });
    await expect(
      w.run(actor, { ...w.input, authority_grant_id: String(second.id) }),
    ).rejects.toMatchObject({
      status: 403,
      response: { code: 'CONDUCT.AUTHORITY.DENIED' },
    });
    expect(writes(w)).toEqual([0, 0, 0]);
  });

  it('accepts the pinned nomination id however its letters are cased', async () => {
    const w = prepare(kind);
    const id = 'abcdef12-0000-4000-8000-0000000000aa';
    nomination(w).id = id;
    await expect(
      w.run(actor, { ...w.input, authority_grant_id: id.toUpperCase() }),
    ).resolves.toHaveProperty('version');
  });
});

/** A person whose identifier has letters, so it can be spelled two ways. */
const SELF = 'abcdef12-0000-4000-8000-00000000000a';

function selfWorld() {
  const w = world();
  w.db.seed('public_users', { id: SELF, tenant_id: TENANT, status: 'active' });
  w.db.seed('profiles', { id: SELF, tenant_id: TENANT, status: 'active' });
  w.db.seed('user_roles', {
    tenant_id: TENANT,
    organization_id: SCHOOL,
    user_id: SELF,
    role: 'teacher',
  });
  return w;
}

it.each([SELF, SELF.toUpperCase()])(
  'NO_SELF: a purpose grant for one`s own id spelled %s is refused',
  async (spelled) => {
    const w = selfWorld();
    const named = seedNomination(w.db, 'conduct.purpose_grants', {
      principal_id: SELF,
    });
    await expect(
      w.purposes.issue(
        { ...actor, principalId: SELF },
        {
          ...dto(),
          authority_grant_id: String(named.id),
          principal_id: spelled,
          partition: 'witness',
          expires_at: '2029-01-01T00:00:00Z',
        },
      ),
    ).rejects.toMatchObject({
      status: 403,
      response: { code: 'CONDUCT.AUTHORITY.DENIED' },
    });
    expect(w.db.rows('conduct_purpose_grants')).toEqual([]);
    expect(writes(w)).toEqual([0, 0, 0]);
  },
);

it.each([SELF, SELF.toUpperCase()])(
  'NO_SELF: appointing one`s own id spelled %s is refused',
  async (spelled) => {
    const w = selfWorld();
    const named = seedNomination(w.db, 'conduct.safety_appointments', {
      principal_id: SELF,
    });
    await expect(
      w.assignments.appoint(
        { ...actor, principalId: SELF },
        {
          ...dto(),
          authority_grant_id: String(named.id),
          principal_id: spelled,
          capability: 'conduct_safety_authority',
        },
      ),
    ).rejects.toMatchObject({
      status: 403,
      response: { code: 'CONDUCT.AUTHORITY.DENIED' },
    });
    expect(w.db.rows('conduct_safety_assignments')).toEqual([]);
    expect(writes(w)).toEqual([0, 0, 0]);
  },
);
