/**
 * Feature 09 FR-015 (J009, PROVISIONAL): the stored `communication.dispatch`
 * school grant also establishes a recipient link, on a session that proved the
 * second factor. Real RolesGuard; only the database and the session are
 * replaced, and no `user_roles` row exists for anyone.
 */
import { Logger, type INestApplication } from '@nestjs/common';
import request from 'supertest';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  grantWorld,
  moduleOver,
  PERSON,
  refusals,
  SCHOOL,
  SIBLING,
  TENANT,
  type GrantWorld,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { CommunicationModule } from './communication.module';
import { actingScope } from './recipient-link.controller';
import { ChangeRecipientLinkDto } from './dto/comm-recipient-link.dto';

jest.setTimeout(300_000);

const CAPABILITY = 'communication.dispatch';
const LEARNER = '40000000-0000-4000-8000-000000000001';
const GUARDIAN = '40000000-0000-4000-8000-000000000002';
const BODY = {
  organization_id: SCHOOL,
  intent_id: '40000000-0000-4000-8000-000000000003',
  learner_ref: LEARNER,
  person_ref: GUARDIAN,
  purpose: 'guardian_messaging',
  effective_from: '2026-01-01T00:00:00.000Z',
};

const listed: unknown[][] = [];
const sqlText = (query: unknown) =>
  (query as { strings?: string[] })?.strings?.join('?') ??
  (query as string[]).join('?');
const sqlValues = (query: unknown) =>
  (query as { values?: unknown[] }).values ?? [];

function world(learnerSchool = SCHOOL, secondFactor = true): GrantWorld {
  const w = grantWorld({
    students: [
      {
        id: LEARNER,
        tenant_id: TENANT,
        organization_id: learnerSchool,
        deleted_at: null,
      },
    ],
    guardians: [{ id: GUARDIAN, tenant_id: TENANT }],
    student_guardians: [
      {
        id: 'link-1',
        tenant_id: TENANT,
        student_id: LEARNER,
        guardian_id: GUARDIAN,
      },
    ],
    learner_relationships: [],
  });
  w.db.$queryRaw = (query: unknown) => {
    const sql = sqlText(query);
    if (sql.includes('count(*)')) return Promise.resolve([{ total: 1n }]);
    if (sql.includes('comm_recipient_relationships r')) {
      listed.push(sqlValues(query));
      return Promise.resolve([
        {
          id: LINK,
          learner_name: 'Amani Were',
          guardian_name: 'Neema Were',
          purpose: 'guardian_messaging',
          state: 'established',
          effective_from: new Date('2026-01-01T00:00:00.000Z'),
          effective_to: null,
          version: 1,
        },
      ]);
    }
    return Promise.resolve(
      secondFactor
        ? [
            {
              factor_id: 'factor-1',
              elevated_at: new Date(),
              principal_epoch: 1,
              has_verified_factor: true,
            },
          ]
        : [],
    );
  };
  return w;
}

describe('FR-015 establishing a recipient link by stored grant', () => {
  let app: INestApplication | undefined;
  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });
  afterAll(() => jest.restoreAllMocks());

  const establish = async (w: GrantWorld, user: object = {}) => {
    app = await moduleOver(w, [CommunicationModule], {
      sub: PERSON,
      sessionId: 'session-1',
      ...user,
    });
    return request(app.getHttpServer())
      .post('/communication/recipient-links')
      .send(BODY);
  };

  it('a holder of the grant establishes the link', async () => {
    const w = world();
    w.named(CAPABILITY);
    const response = await establish(w);
    expect(response.status).toBe(201);
    expect(w.rows('user_roles')).toEqual([]);
  });

  it.each(refusals(CAPABILITY))('%s is refused', async (_case, arrange) => {
    const w = world();
    arrange(w);
    expect((await establish(w)).status).toBe(403);
  });

  it("refuses another school's learner", async () => {
    const w = world(SIBLING);
    w.named(CAPABILITY);
    expect((await establish(w)).status).toBe(403);
  });

  it('refuses a support session', async () => {
    const w = world();
    w.named(CAPABILITY);
    const response = await establish(w, {
      actorSub: '30000000-0000-4000-8000-000000000009',
      impersonationSessionId: '50000000-0000-4000-8000-000000000001',
    });
    expect(response.status).toBe(403);
  });

  it('asks for the second factor', async () => {
    const w = world(SCHOOL, false);
    w.named(CAPABILITY);
    const response = await establish(w);
    expect(response.status).toBe(403);
    expect(JSON.stringify(response.body)).toContain('STEP_UP');
  });
});

const LINK = '40000000-0000-4000-8000-000000000004';
const SECOND_LEARNER = '40000000-0000-4000-8000-000000000005';
const SUPPORT = {
  actorSub: '30000000-0000-4000-8000-000000000009',
  impersonationSessionId: '50000000-0000-4000-8000-000000000001',
};

/** One link of the learner, and one learner of the sibling school. */
function linkedWorld(learnerSchool = SCHOOL, secondFactor = true): GrantWorld {
  const w = world(learnerSchool, secondFactor);
  w.rows('students')[0].first_name = 'Amani';
  w.rows('students')[0].last_name = 'Were';
  w.rows('students')[0].admission_number = 'A-1';
  w.rows('students').push({
    id: SECOND_LEARNER,
    tenant_id: TENANT,
    organization_id: SIBLING,
    deleted_at: null,
    first_name: 'Sibling',
    last_name: 'Child',
    admission_number: 'S-1',
  });
  Object.assign(w.rows('guardians')[0], {
    first_name: 'Neema',
    last_name: 'Were',
    phone_primary: '0700',
    student_guardians: [{ student_id: LEARNER, tenant_id: TENANT }],
  });
  w.rows('comm_recipient_relationships').push({
    id: LINK,
    tenant_id: TENANT,
    learner_ref: LEARNER,
    person_ref: GUARDIAN,
    purpose: 'guardian_messaging',
    state: 'established',
    effective_from: new Date('2026-01-01T00:00:00.000Z'),
    effective_to: null,
    version: 1,
  });
  return w;
}

describe('FR-015 dispute, narrow, revoke and the pickers by stored grant', () => {
  let app: INestApplication | undefined;
  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });
  afterAll(() => jest.restoreAllMocks());

  const open = async (w: GrantWorld, user: object = {}) => {
    app = await moduleOver(w, [CommunicationModule], {
      sub: PERSON,
      sessionId: 'session-1',
      ...user,
    });
    return request(app.getHttpServer());
  };

  const changes: [string, Record<string, unknown>][] = [
    ['dispute', {}],
    ['narrow', { effective_to: '2027-06-01T00:00:00.000Z' }],
    ['revoke', {}],
  ];
  const change = (action: string, extra: object = {}) => ({
    intent_id: '40000000-0000-4000-8000-000000000006',
    base_version: 1,
    action,
    reason: 'Family asked for it',
    organization_id: SCHOOL,
    ...extra,
  });

  it.each(changes)('a holder of the grant may %s', async (action, extra) => {
    const w = linkedWorld();
    w.named(CAPABILITY);
    const http = await open(w);
    const response = await http
      .patch(`/communication/recipient-links/${LINK}`)
      .send(change(action, extra));
    expect(response.status).toBe(200);
    expect(w.rows('user_roles')).toEqual([]);
  });

  const routes: [string, string, object | undefined][] = [
    ['patch', `/communication/recipient-links/${LINK}`, change('revoke')],
    [
      'get',
      `/communication/recipient-links/learner-candidates?organization_id=${SCHOOL}`,
      undefined,
    ],
    [
      'get',
      `/communication/recipient-links/guardian-candidates?learner_ref=${LEARNER}`,
      undefined,
    ],
    [
      'get',
      `/communication/recipient-links?organization_id=${SCHOOL}`,
      undefined,
    ],
    [
      'get',
      `/communication/recipient-links/dispatchable?learner_ref=${LEARNER}&person_ref=${GUARDIAN}&purpose=guardian_messaging`,
      undefined,
    ],
  ];
  const call = async (
    w: GrantWorld,
    [method, path, body]: (typeof routes)[number],
    user: object = {},
  ) => {
    const http = await open(w, user);
    return method === 'patch' ? http.patch(path).send(body) : http.get(path);
  };

  it.each(routes)('%s %s refuses without the grant', async (...route) => {
    const w = linkedWorld();
    expect((await call(w, [route[0], route[1], route[2]])).status).toBe(403);
    expect(w.rows('comm_recipient_relationships')[0].state).toBe('established');
  });

  it.each(routes)('%s %s refuses a support session', async (...route) => {
    const w = linkedWorld();
    w.named(CAPABILITY);
    const response = await call(w, [route[0], route[1], route[2]], SUPPORT);
    expect(response.status).toBe(403);
  });

  it.each(routes)('%s %s asks for the second factor', async (...route) => {
    const w = linkedWorld(SCHOOL, false);
    w.named(CAPABILITY);
    const response = await call(w, [route[0], route[1], route[2]]);
    expect(response.status).toBe(403);
    expect(JSON.stringify(response.body)).toContain('STEP_UP');
  });

  it("refuses a change to another school's link", async () => {
    const w = linkedWorld(SIBLING);
    w.named(CAPABILITY);
    const response = await call(w, routes[0]);
    expect(response.status).toBe(403);
    expect(w.rows('comm_recipient_relationships')[0].state).toBe('established');
  });

  it("lists only the learners of the grant's school, by name", async () => {
    const w = linkedWorld();
    w.named(CAPABILITY);
    const response = await call(w, routes[1]);
    expect(response.status).toBe(200);
    expect(response.body.items).toEqual([
      { id: LEARNER, name: 'Amani Were', admission_number: 'A-1' },
    ]);
  });

  it("lists a learner's guardians by name and nothing else", async () => {
    const w = linkedWorld();
    w.named(CAPABILITY);
    const response = await call(w, routes[2]);
    expect(response.status).toBe(200);
    expect(response.body.items).toEqual([{ id: GUARDIAN, name: 'Neema Were' }]);
  });

  it("refuses the guardians of another school's learner", async () => {
    const w = linkedWorld();
    w.named(CAPABILITY);
    const http = await open(w);
    const response = await http.get(
      `/communication/recipient-links/guardian-candidates?learner_ref=${SECOND_LEARNER}`,
    );
    expect(response.status).toBe(403);
  });

  it.each(routes)(
    '%s %s refuses a role label without the grant',
    async (...route) => {
      const w = linkedWorld();
      w.rows('user_roles').push({
        user_id: PERSON,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        role: 'school_admin',
      });
      expect((await call(w, [route[0], route[1], route[2]])).status).toBe(403);
    },
  );

  it('lists the links of one school by name and state, without contact data', async () => {
    const w = linkedWorld();
    w.named(CAPABILITY);
    listed.length = 0;
    const response = await call(w, routes[3]);
    expect(response.status).toBe(200);
    expect(response.body.items).toEqual([
      {
        id: LINK,
        learner_name: 'Amani Were',
        guardian_name: 'Neema Were',
        purpose: 'guardian_messaging',
        state: 'established',
        effective_from: '2026-01-01T00:00:00.000Z',
        effective_to: null,
        version: 1,
      },
    ]);
    expect(listed[0]).toEqual([TENANT, SCHOOL, 26]);
  });

  it('does not list a school the grant does not cover', async () => {
    const w = linkedWorld();
    w.named(CAPABILITY);
    const http = await open(w);
    const response = await http.get(
      `/communication/recipient-links?organization_id=${SIBLING}`,
    );
    expect([403, 404]).toContain(response.status);
  });

  it('a change needs a reason that says something', async () => {
    for (const reason of [undefined, '  ']) {
      const dto = plainToInstance(ChangeRecipientLinkDto, {
        ...change('revoke'),
        reason,
      });
      expect((await validate(dto)).map((error) => error.property)).toEqual([
        'reason',
      ]);
    }
  });

  it.each([
    ['no learner link', [] as object[], []],
    [
      'a disputed relationship',
      undefined,
      [{ state: 'disputed', effective_to: null }],
    ],
    [
      'only an ended relationship',
      undefined,
      [{ state: 'revoked', effective_to: null }],
    ],
  ])(
    'establishing refuses a guardian with %s',
    async (_case, links, records) => {
      const w = linkedWorld();
      w.named(CAPABILITY);
      w.rows('comm_recipient_relationships').length = 0;
      if (links) w.rows('student_guardians').length = 0;
      for (const record of records)
        w.rows('learner_relationships').push({
          id: 'record-1',
          tenant_id: TENANT,
          learner_id: LEARNER,
          party_type: 'guardian',
          party_id: GUARDIAN,
          purpose: 'guardian',
          effective_from: new Date('2026-01-01T00:00:00.000Z'),
          ...record,
        });
      const http = await open(w);
      const response = await http
        .post('/communication/recipient-links')
        .send(BODY);
      expect(response.status).toBe(403);
      expect(JSON.stringify(response.body)).toContain('GUARDIAN_NOT_LINKED');
      expect(w.rows('comm_recipient_relationships')).toEqual([]);
    },
  );

  it.each(['patch', 'post'])(
    '%s reads the grant again inside the writing transaction',
    async (method) => {
      const w = linkedWorld();
      const grant = w.named(CAPABILITY);
      if (method === 'post') w.rows('comm_recipient_relationships').length = 0;
      const transaction = w.db.$transaction as (...args: unknown[]) => unknown;
      // The grant is revoked between the guard and the writing transaction.
      w.db.$transaction = (...args: unknown[]) => {
        w.rows('access_grants').length = 0;
        return transaction(...args);
      };
      expect(grant).toBeDefined();
      const http = await open(w);
      const response =
        method === 'patch'
          ? await http
              .patch(`/communication/recipient-links/${LINK}`)
              .send(change('revoke'))
          : await http.post('/communication/recipient-links').send(BODY);
      expect(response.status).toBe(403);
      expect(JSON.stringify(response.body)).toContain('authority is missing');
      expect(
        w.rows('comm_recipient_relationships').map((row) => row.state),
      ).toEqual(method === 'patch' ? ['established'] : []);
    },
  );

  it('the acting school narrows a change for a holder at two schools', async () => {
    const w = linkedWorld();
    w.named(CAPABILITY);
    w.named(CAPABILITY, { organization_id: SIBLING });
    const http = await open(w);
    const response = await http
      .patch(`/communication/recipient-links/${LINK}`)
      .send({ ...change('revoke'), organization_id: SIBLING });
    expect([403, 404]).toContain(response.status);
    expect(w.rows('comm_recipient_relationships')[0].state).toBe('established');
  });

  it('narrows a two-school holder to the school named, and refuses another', () => {
    const req = {
      organizationScope: {
        tenantWide: false,
        organizationIds: [SCHOOL, SIBLING],
      },
    } as never;
    expect(actingScope(req, SIBLING).organizationIds).toEqual([SIBLING]);
    expect(() => actingScope(req, TENANT)).toThrow('school refused');
  });
});
