/**
 * J085 and J161 (feature 91 FR-022, feature 92 FR-018): the governed TVET
 * request routes admit a person who holds only the stored drafter grant,
 * through the real module, routes, guards and reader. Only authentication and
 * the database are replaced.
 */
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  grantWorld,
  moduleOver,
  PERSON,
  refusals,
  SCHOOL,
  SIBLING,
  TENANT,
  type Row,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { TvetModule } from './tvet.module';

const ROUTES = [
  [
    'J085 placement records',
    '/tvet/placement-record-requests',
    'tvet.placement_record_request.create',
  ],
  [
    'J161 assessor qualifications',
    '/tvet/assessor-qualification-requests',
    'tvet.assessor_qualification_request.create',
  ],
] as const;

const world = () =>
  grantWorld({
    staff: [
      {
        id: '80000000-0000-4000-8000-000000000001',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        user_id: PERSON,
        deleted_at: null,
      },
    ],
  });

describe.each(ROUTES)(
  '%s: stored grant-only holder',
  (_name, path, capability) => {
    let app: INestApplication;
    const over = async (w: ReturnType<typeof world>, user: Row = {}) => {
      app = await moduleOver(w, [TvetModule], user);
      return request(app.getHttpServer());
    };
    afterEach(async () => {
      await app?.close();
    });
    const list = (school: string) =>
      `${path}?organization_id=${school}&own=true`;

    it('reads their own requests with no role label row', async () => {
      const w = world();
      w.named(capability);
      const res = await (await over(w)).get(list(SCHOOL));
      expect(res.status).toBe(200);
      expect(res.body.data).toEqual([]);
      expect(w.rows('user_roles')).toEqual([]);
    });

    it.each(refusals(capability))('refuses %s', async (_case, arrange) => {
      const w = world();
      arrange(w);
      const res = await (await over(w)).get(list(SCHOOL));
      expect(res.status).toBe(403);
    });

    it('refuses the holder at a school outside the grant', async () => {
      const w = world();
      w.named(capability);
      const res = await (await over(w)).get(list(SIBLING));
      expect(res.status).toBe(403);
    });

    it('refuses the holder identity while impersonated', async () => {
      const w = world();
      w.named(capability);
      const res = await (
        await over(w, { actorSub: '30000000-0000-4000-8000-000000000009' })
      ).get(list(SCHOOL));
      expect(res.status).toBe(403);
    });
  },
);
