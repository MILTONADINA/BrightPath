/**
 * Ledger BM-242, EV-1: the six outcome-evidence reads over the real
 * AlumniOutcomesModule and SchoolCapabilityGuard, session stubbed only. The
 * register rows are PENDING and refuse every route, so they are opened here
 * (a release fence, not an authorization guard); one case leaves them shut.
 * An admitted holder reads the unbound release admission's refusal.
 */
import request = require('supertest');
import {
  grantWorld,
  moduleOver,
  refusals,
  SCHOOL,
  SIBLING,
  type GrantWorld,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { AlumniOutcomesModule } from './alumni-outcomes.module';

let registerOpen = true;
jest.mock('./alumni-outcomes-register', () => {
  const actual = jest.requireActual<
    typeof import('./alumni-outcomes-register')
  >('./alumni-outcomes-register');
  return {
    ...actual,
    rowActivationBlockers: (
      row: Parameters<typeof actual.rowActivationBlockers>[0],
    ) => (registerOpen ? [] : actual.rowActivationBlockers(row)),
  };
});
afterEach(() => (registerOpen = true));

const CAPABILITY = 'alumni.outcome_evidence.read';
const BASE = '/alumni/outcomes/evidence';
const READS = ['metric-values', 'geography', 'journeys'].flatMap((family) => [
  `${BASE}/${family}`,
  `${BASE}/${family}/subject-1`,
]);

async function read(
  world: GrantWorld,
  path: string,
  school = SCHOOL,
  user: Record<string, unknown> = {},
) {
  const app = await moduleOver(world, [AlumniOutcomesModule], user);
  try {
    return await request(app.getHttpServer() as never).get(
      `${path}?organization_id=${school}`,
    );
  } finally {
    await app.close();
  }
}

describe.each(READS)('EV-1 %s', (path) => {
  it('admits a stored grant holder who has no administrator label', async () => {
    const world = grantWorld();
    world.named(CAPABILITY);
    const answer = await read(world, path);
    expect(answer.body).toMatchObject({
      code: 'ALUMNI.EVIDENCE.RELEASE_DISABLED',
    });
  });

  it.each(refusals(CAPABILITY))('refuses %s', async (_label, arrange) => {
    const world = grantWorld();
    arrange(world);
    expect((await read(world, path)).status).toBe(403);
  });

  it('refuses an administrator role label row', async () => {
    const world = grantWorld({
      user_roles: [
        {
          user_id: '30000000-0000-4000-8000-000000000001',
          organization_id: SCHOOL,
          role: 'admin',
          is_active: true,
        },
      ],
    });
    expect((await read(world, path)).status).toBe(403);
  });

  it('refuses the holder naming a sibling school', async () => {
    const world = grantWorld();
    world.named(CAPABILITY);
    // The grant door answers not-found outside the held schools.
    expect((await read(world, path, SIBLING)).status).toBe(404);
  });

  it('refuses a support session', async () => {
    const world = grantWorld();
    world.named(CAPABILITY);
    const answer = await read(world, path, SCHOOL, {
      impersonationSessionId: 's-1',
      actorSub: '30000000-0000-4000-8000-000000000009',
    });
    expect(answer.status).toBe(403);
  });

  it('stays disabled while its register row is PENDING', async () => {
    registerOpen = false;
    const world = grantWorld();
    world.named(CAPABILITY);
    expect((await read(world, path)).body).toMatchObject({
      code: 'RELEASE.OPERATION.DISABLED',
    });
  });
});

describe.each(['metric-values', 'geography', 'journeys'])(
  'EV-1 the read grant opens no write: %s',
  (family) => {
    it.each([`${BASE}/${family}`, `${BASE}/${family}/x/publish`])(
      'refuses POST %s to a holder of the read grant only',
      async (path) => {
        const world = grantWorld();
        world.named(CAPABILITY);
        const app = await moduleOver(world, [AlumniOutcomesModule]);
        try {
          const answer = await request(app.getHttpServer() as never)
            .post(path)
            .send({ organization_id: SCHOOL });
          expect(answer.status).toBe(403);
        } finally {
          await app.close();
        }
      },
    );
  },
);
