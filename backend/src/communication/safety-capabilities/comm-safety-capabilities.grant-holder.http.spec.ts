/**
 * Feature 09 FR-027, journey J063: the projection answers from the stored named
 * grants at the chosen school, through the real module, guard, grant source and
 * reader. Only authentication and the database are replaced.
 */
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  grantWorld,
  moduleOver,
  refusals,
  SCHOOL,
  SIBLING,
  type GrantWorld,
} from '../../auth/role-grants/named-grant-route.spec-helper';
import { CommunicationModule } from '../communication.module';

const CAPABILITY = 'communication.outbox.read';
const READ = `/communication/capabilities?organization_id=${SCHOOL}`;

describe('FR-027 stored grant-only holder (J063)', () => {
  let app: INestApplication;
  const over = async (world: GrantWorld, user: Record<string, unknown> = {}) => {
    app = await moduleOver(world, [CommunicationModule], user);
    return request(app.getHttpServer());
  };
  afterEach(async () => {
    await app?.close();
  });

  it('answers the holder the one capability the grant names', async () => {
    const world = grantWorld();
    world.named(CAPABILITY);
    const res = await (await over(world)).get(READ);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ capabilities: [CAPABILITY], undetermined: [] });
    expect(world.rows('user_roles')).toEqual([]);
  });

  it.each(refusals(CAPABILITY))('publishes nothing for %s', async (_n, arrange) => {
    const world = grantWorld();
    arrange(world);
    const res = await (await over(world)).get(READ);
    expect(res.status).toBe(200);
    expect(res.body.capabilities).toEqual([]);
  });

  it('does not carry a grant to the sibling school', async () => {
    const world = grantWorld();
    world.named(CAPABILITY);
    const res = await (await over(world)).get(
      `/communication/capabilities?organization_id=${SIBLING}`,
    );
    expect(res.body.capabilities).toEqual([]);
  });
});
