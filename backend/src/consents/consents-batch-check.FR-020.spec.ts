/**
 * features/feature-83 FR-020 (J074). The real guard chain: only authentication
 * supplies the session. The admitted person holds a stored grant and no role
 * label.
 */
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  grantWorld,
  moduleOver,
  OTHER_TENANT,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  type GrantWorld,
  type Row,
} from '../auth/role-grants/named-grant-route.spec-helper';
import {
  PROVEN_SESSION,
  proveSecondFactor,
} from '../auth/role-grants/second-factor-session.spec-helper';
import { ConsentsModule } from './consents.module';

jest.setTimeout(120_000);

const CAPABILITY = 'privacy.consent.batch_check';
const TARGET = '40000000-0000-4000-8000-000000000001';

describe('FR-020 batch consent check by stored grant', () => {
  let app: INestApplication;
  let reads: unknown[][];

  async function start(arrange: (world: GrantWorld) => void, user: Row) {
    const world = grantWorld();
    arrange(world);
    reads = [];
    proveSecondFactor(world, (query) => {
      reads.push(query.values ?? []);
      return [{ user_id: TARGET }];
    });
    app = await moduleOver(world, [ConsentsModule], user);
  }

  const check = () =>
    request(app.getHttpServer())
      .post('/consents/batch-check')
      .send({ userIds: [TARGET], type: 'sms' });

  afterEach(async () => {
    await app?.close();
  });

  it('admits a holder of only the stored grant, within the granted school', async () => {
    await start((world) => world.named(CAPABILITY), PROVEN_SESSION);
    const response = await check().expect(200);
    expect(response.body).toEqual([{ user_id: TARGET, opted_in: true }]);
    const values = reads.flat(2);
    expect(values).toContain(TENANT);
    expect(values).toContain(SCHOOL);
    expect(values).not.toContain(SIBLING);
  });

  it.each([
    ['no grant', () => undefined],
    [
      'an administrator role label with no stored grant',
      (world: GrantWorld) =>
        world.rows('user_roles').push({
          user_id: PERSON,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          role: 'admin',
        }),
    ],
    [
      'a grant of another tenant',
      (world: GrantWorld) =>
        world.named(CAPABILITY, { tenant_id: OTHER_TENANT }),
    ],
    [
      'a revoked grant',
      (world: GrantWorld) => world.revoke(world.named(CAPABILITY)),
    ],
  ])('refuses %s and reads no consent', async (_name, arrange) => {
    await start(arrange, PROVEN_SESSION);
    await check().expect(403);
    expect(reads).toEqual([]);
  });

  it('asks for the second factor before admitting the grant', async () => {
    await start((world) => world.named(CAPABILITY), {});
    const response = await check().expect(403);
    expect(JSON.stringify(response.body)).toMatch(/step.?up/i);
    expect(reads).toEqual([]);
  });
});
