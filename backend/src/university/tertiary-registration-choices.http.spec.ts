/**
 * J071 FR-026: the pickers of the registration screen, for the submit grant
 * holder only and for their school only.
 */
import { Logger, type INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  bootstrap,
  grantRow,
  LEARNER,
  OTHER_SCHOOL,
  SCHOOL,
  YEAR,
  type world,
} from './university-registration-grant-world.spec-helper';

const OTHER_TENANT = 'f0000000-0000-4000-8000-00000000000f';

let app: INestApplication;
let w: ReturnType<typeof world>;

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => jest.restoreAllMocks());
afterEach(() => app?.close());

async function start(
  session: Parameters<typeof world>[0] = { proven: true },
  user: object = {},
) {
  ({ app, w } = await bootstrap(session, user));
}

const choices = (query: Record<string, string>) =>
  request(app.getHttpServer())
    .get('/tertiary/registration-choices')
    .query({ schoolId: SCHOOL, ...query });

describe('J071 registration choices', () => {
  it('lists learners, years and published offerings of the school', async () => {
    await start();
    w.grants.rows.push(grantRow());
    w.tables.academic_years = [
      {
        id: YEAR,
        tenant_id: w.tables.students[0].tenant_id,
        name: '2026',
        start_date: new Date('2026-01-01'),
      },
    ];
    const learners = await choices({ kind: 'learners' }).expect(200);
    expect(learners.body.items.map((i: { id: string }) => i.id)).toContain(
      LEARNER,
    );
    expect(learners.body).toMatchObject({ page: 1, hasMore: false });
    const years = await choices({ kind: 'academic-years' }).expect(200);
    expect(years.body.items).toEqual([{ id: YEAR, label: '2026' }]);
    const offerings = await choices({
      kind: 'offerings',
      academicYearId: YEAR,
    }).expect(200);
    expect(offerings.body.items.length).toBeGreaterThan(0);
    await choices({ kind: 'offerings' }).expect(400);
    await choices({ kind: 'learners', page: '2' })
      .expect(200)
      .expect((r) => expect(r.body.items).toEqual([]));
  });

  it.each(['admin', 'registrar'])(
    'the %s label with no grant reads nothing',
    async (role) => {
      await start({ proven: true, roles: [role] });
      await choices({ kind: 'learners' }).expect(403);
    },
  );

  it.each([
    ['another school', { organization_id: OTHER_SCHOOL }],
    ['another tenant', { tenant_id: OTHER_TENANT }],
  ])('a grant of %s admits nobody here', async (_name, over) => {
    await start();
    w.grants.rows.push(grantRow(over));
    const response = await choices({ kind: 'learners' });
    expect([403, 404]).toContain(response.status);
  });

  it('refuses a support session, and asks for step-up', async () => {
    await start({ proven: true }, { actorSub: LEARNER });
    w.grants.rows.push(grantRow());
    await choices({ kind: 'learners' }).expect(403);
    await app.close();
    await start({ proven: false });
    w.grants.rows.push(grantRow());
    const response = await choices({ kind: 'learners' }).expect(403);
    expect(JSON.stringify(response.body)).toContain('STEP_UP');
  });
});
