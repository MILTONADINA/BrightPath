/**
 * Feature 16 AC-J082-1: the staff picker of the current-transition screen, over
 * HTTP with the real RolesGuard grant door. Only the session is stubbed; the
 * holder has a stored grant and no user_roles row.
 */
import type { INestApplication } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import request = require('supertest');
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import {
  grantWorld,
  moduleOver,
  refusals,
  type GrantWorld,
  OTHER_TENANT,
  SCHOOL,
  SIBLING,
  TENANT,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { EmploymentCurrentTransitionModule } from './employment-current-transition.module';

const CAPABILITY = 'employment.exit.read';
const uuid = (n: number) =>
  `40000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

function world(): GrantWorld {
  const member = (
    n: number,
    over: Record<string, unknown> = {},
  ): Record<string, unknown> => ({
    id: uuid(n),
    tenant_id: TENANT,
    organization_id: SCHOOL,
    staff_number: `S-${n}`,
    deleted_at: null,
    profiles: { full_name: `Person ${n}` },
    salary: 'never-selected',
    ...over,
  });
  return grantWorld({
    staff: [
      member(1),
      member(2),
      member(3, { organization_id: SIBLING }),
      member(4, { tenant_id: OTHER_TENANT }),
      member(5, { deleted_at: new Date('2022-01-01T00:00:00Z') }),
    ],
  });
}

describe('J082 GET /employment-exit/staff', () => {
  let app: INestApplication;
  afterEach(async () => app.close());

  async function list(
    built: GrantWorld,
    query = '',
    user: Record<string, unknown> = {},
  ) {
    // The application-wide validation pipe, as app-setup binds it.
    app = await moduleOver(
      built,
      [
        EmploymentCurrentTransitionModule,
        {
          module: class Validation {},
          providers: [
            { provide: APP_PIPE, useClass: BrightPathValidationPipe },
          ],
        },
      ],
      user,
    );
    return request(app.getHttpServer()).get(`/employment-exit/staff${query}`);
  }

  it('admits a stored grant and lists the staff of the granted school only', async () => {
    const built = world();
    built.named(CAPABILITY);
    const response = await list(built);
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      pagination: 'LIVE_KEYSET',
      items: [
        { id: uuid(1), staff_number: 'S-1', full_name: 'Person 1' },
        { id: uuid(2), staff_number: 'S-2', full_name: 'Person 2' },
      ],
      next_cursor: null,
    });
  });

  it('pages by cursor and refuses more than 100', async () => {
    const built = world();
    built.named(CAPABILITY);
    const first = await list(built, '?limit=1');
    expect(first.body.next_cursor).toBe(uuid(1));
    await app.close();
    const second = await list(built, `?limit=1&cursor=${uuid(1)}`);
    expect(second.body.items.map((i: { id: string }) => i.id)).toEqual([
      uuid(2),
    ]);
    expect(second.body.next_cursor).toBeNull();
    await app.close();
    expect((await list(built, '?limit=101')).status).toBe(400);
    await app.close();
    expect((await list(built, `?cursor=${uuid(3)}`)).status).toBe(400);
  });

  it('refuses a support session', async () => {
    const built = world();
    built.named(CAPABILITY);
    const response = await list(built, '', {
      actorSub: 'operator-1',
      impersonationSessionId: 'session-1',
    });
    expect(response.status).toBe(403);
    expect(JSON.stringify(response.body)).not.toContain('Person');
  });

  it.each(refusals(CAPABILITY))('refuses %s', async (_name, arrange) => {
    const built = world();
    arrange(built);
    const response = await list(built);
    expect([403, 404]).toContain(response.status);
    expect(JSON.stringify(response.body)).not.toContain('Person');
  });
});
