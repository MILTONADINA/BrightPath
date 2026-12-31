/**
 * AC-J056-3: GET /platform/performance through the real platform operator grant
 * guard. Only the session is stubbed; the operator has a stored platform grant
 * and no user_roles row.
 */
import type { INestApplication } from '@nestjs/common';
import request = require('supertest');
import {
  grantWorld,
  moduleOver,
  PAST,
  PERSON,
  TENANT,
  type GrantWorld,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { PlatformPerformanceModule } from './platform-performance.module';

const operatorRow = {
  role: 'platform_operator',
  tenant_id: null,
  organization_id: null,
  scope_kind: 'PLATFORM',
};

function world(): GrantWorld {
  const built = grantWorld();
  built.db.profiles = {
    findFirst: () =>
      Promise.resolve({ id: PERSON, tenant_id: null, status: 'active' }),
    findUnique: () =>
      Promise.resolve({ id: PERSON, tenant_id: null, status: 'active' }),
    findMany: () =>
      Promise.resolve([
        { id: PERSON, tenant_id: null, status: 'active', archived_at: null },
      ]),
  };
  built.db.$queryRaw = () => Promise.resolve([]);
  return built;
}

describe('J056 GET /platform/performance', () => {
  let app: INestApplication;
  afterEach(async () => app.close());

  async function read(
    built: GrantWorld,
    user: Record<string, unknown> = { tenant_id: undefined },
  ) {
    app = await moduleOver(built, [PlatformPerformanceModule], user);
    return request(app.getHttpServer()).get('/platform/performance');
  }

  it('admits a live platform operator grant', async () => {
    const built = world();
    built.grant(operatorRow);
    const response = await read(built);
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      request_count: 0,
      average_latency_ms: null,
    });
  });

  it.each([
    ['no grant', (_w: GrantWorld) => undefined],
    [
      'an ended grant',
      (w: GrantWorld) => w.grant({ ...operatorRow, effective_to: PAST }),
    ],
    [
      'a revoked grant',
      (w: GrantWorld) => {
        const row = w.grant(operatorRow);
        w.db.platform_grant_revocations = {
          findMany: () => Promise.resolve([{ grant_id: row.id }]),
        };
      },
    ],
    [
      'a school administrator grant of a tenant',
      (w: GrantWorld) =>
        w.grant({ role: 'school_administrator', tenant_id: TENANT }),
    ],
  ])('refuses %s', async (_name, arrange) => {
    const built = world();
    arrange(built);
    expect((await read(built)).status).toBe(403);
  });

  it('refuses a support session', async () => {
    const built = world();
    built.grant(operatorRow);
    const response = await read(built, {
      tenant_id: undefined,
      actorSub: 'operator-1',
      impersonationSessionId: 'session-1',
    });
    expect(response.status).toBe(403);
  });
});
