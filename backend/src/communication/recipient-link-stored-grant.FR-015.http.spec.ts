/**
 * Feature 09 FR-015 (J009, PROVISIONAL): the stored `communication.dispatch`
 * school grant also establishes a recipient link, on a session that proved the
 * second factor. Real RolesGuard; only the database and the session are
 * replaced, and no `user_roles` row exists for anyone.
 */
import { Logger, type INestApplication } from '@nestjs/common';
import request from 'supertest';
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

jest.setTimeout(300_000);

const CAPABILITY = 'communication.dispatch';
const LEARNER = '40000000-0000-4000-8000-000000000001';
const GUARDIAN = '40000000-0000-4000-8000-000000000002';
const BODY = {
  intent_id: '40000000-0000-4000-8000-000000000003',
  learner_ref: LEARNER,
  person_ref: GUARDIAN,
  purpose: 'guardian_messaging',
  effective_from: '2026-01-01T00:00:00.000Z',
};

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
  });
  w.db.$queryRaw = () =>
    Promise.resolve(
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
