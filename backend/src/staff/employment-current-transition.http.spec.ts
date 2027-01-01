/**
 * Feature 16 Screen Requirements "Staff detail" (J082, PROVISIONAL): the current
 * employment transition, over HTTP with the real RolesGuard grant door. Only the
 * session is stubbed; the holder has a stored grant and no user_roles row.
 */
import type { INestApplication } from '@nestjs/common';
import request = require('supertest');
import {
  grantWorld,
  moduleOver,
  refusals,
  type GrantWorld,
  OTHER_TENANT,
  SCHOOL,
  SIBLING,
  table,
  TENANT,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { EmploymentCurrentTransitionModule } from './employment-current-transition.module';

const CAPABILITY = 'employment.exit.read';
const uuid = (n: number) =>
  `40000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const STAFF = uuid(1);
const QUIET = uuid(2);
const AWAY = uuid(3);
const day = (value: string) => new Date(`${value}T00:00:00Z`);

function world(): GrantWorld {
  const member = (id: string, organization_id: string, tenant = TENANT) => ({
    id,
    tenant_id: tenant,
    organization_id,
    deleted_at: null,
  });
  const transition = (n: number, over: Record<string, unknown>) => ({
    id: uuid(100 + n),
    tenant_id: TENANT,
    organization_id: SCHOOL,
    staff_id: STAFF,
    created_at: day('2020-01-01'),
    ...over,
  });
  const built = grantWorld({
    tenants: [{ id: TENANT, timezone: 'Africa/Nairobi' }],
    staff: [
      member(STAFF, SCHOOL),
      member(QUIET, SCHOOL),
      member(AWAY, SIBLING),
    ],
    employment_transitions: [
      transition(1, {
        transition_type: 'transfer',
        effective_date: day('2021-01-01'),
      }),
      transition(2, {
        transition_type: 'retirement',
        effective_date: day('2022-06-30'),
      }),
      transition(3, {
        transition_type: 'resignation',
        effective_date: day('2999-01-01'),
      }),
      transition(4, {
        transition_type: 'contract_end',
        effective_date: day('2023-01-01'),
        tenant_id: OTHER_TENANT,
      }),
    ],
  });
  // The shared double orders by id only; this read depends on effective_date.
  const transitions = built.db.employment_transitions as ReturnType<
    typeof table
  >;
  const filtered = transitions.findMany;
  transitions.findMany = async (query) => {
    expect(query?.orderBy).toEqual([
      { effective_date: 'desc' },
      { created_at: 'desc' },
    ]);
    const hit = await filtered({ where: query?.where });
    return hit
      .sort((a, b) => Number(b.effective_date) - Number(a.effective_date))
      .slice(0, query?.take);
  };
  return built;
}

describe('J082 GET /staff/:id/employment-transitions/current', () => {
  let app: INestApplication;
  afterEach(async () => app.close());

  async function read(
    built: GrantWorld,
    staffId: string,
    user: Record<string, unknown> = {},
  ) {
    app = await moduleOver(built, [EmploymentCurrentTransitionModule], user);
    return request(app.getHttpServer()).get(
      `/staff/${staffId}/employment-transitions/current`,
    );
  }

  it('admits a stored grant and answers the latest effective transition', async () => {
    const built = world();
    built.named(CAPABILITY);
    const response = await read(built, STAFF);
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      current: {
        id: uuid(102),
        transition_type: 'retirement',
        effective_date: '2022-06-30',
      },
    });
  });

  it("counts a transition from the school's own day, not the UTC day", async () => {
    // 22:30 UTC on 29 June is already 30 June in Nairobi.
    jest.useFakeTimers({
      now: new Date('2022-06-29T22:30:00Z'),
      doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'setInterval'],
    });
    try {
      const built = world();
      built.named(CAPABILITY);
      const response = await read(built, STAFF);
      expect(response.body).toMatchObject({
        current: { transition_type: 'retirement' },
      });
    } finally {
      jest.useRealTimers();
    }
  });

  it('says there is none for a member of the school with no transition', async () => {
    const built = world();
    built.named(CAPABILITY);
    const response = await read(built, QUIET);
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ current: null });
  });

  it('does not find a member of a sibling school', async () => {
    const built = world();
    built.named(CAPABILITY);
    expect((await read(built, AWAY)).status).toBe(404);
  });

  it('refuses a support session', async () => {
    const built = world();
    built.named(CAPABILITY);
    const response = await read(built, STAFF, {
      actorSub: 'operator-1',
      impersonationSessionId: 'session-1',
    });
    expect(response.status).toBe(403);
    expect(JSON.stringify(response.body)).not.toContain('retirement');
  });

  it.each(refusals(CAPABILITY))('refuses %s', async (_name, arrange) => {
    const built = world();
    arrange(built);
    const response = await read(built, STAFF);
    expect([403, 404]).toContain(response.status);
    expect(JSON.stringify(response.body)).not.toContain('retirement');
  });
});
