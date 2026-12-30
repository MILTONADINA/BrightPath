/**
 * Feature 62 SR-002, SR-007 and feature 03 FR-012 at the HTTP routes of wave
 * a1: the caller never names the school in a request body, and a support
 * impersonation session drafts nothing (the publisher check refuses it too, so
 * an administrator can never draft as a person and publish as themselves).
 */
import request from 'supertest';
import { W } from '../departments/school-records/school-record-world.spec-helper';
import {
  LEARNER_DRAFT_ROUTES,
  SCHOOL_DRAFT_ROUTES,
  draftingApp,
} from './wave-a1.drafting-routes.spec-helper';

describe('wave a1 governed school record routes take the school from the path', () => {
  it.each(SCHOOL_DRAFT_ROUTES.map((route) => [route.name, route]))(
    'SR-002 %s: a body naming a sibling school is refused as an unknown field and writes nothing',
    async (_name, route) => {
      const t = await draftingApp();
      const http = request(t.app.getHttpServer());

      const named = await http
        .post(route.path(W.schoolA))
        .send({ ...route.body(), school_id: W.schoolB });
      expect(named.status).toBe(400);
      expect(named.text).toContain('property school_id should not exist');
      expect(t.world.rows(route.table)).toBe(0);

      const drafted = await http.post(route.path(W.schoolA)).send(route.body());
      expect(drafted.status).toBe(201);
      expect(drafted.text).toContain(W.schoolA);
      expect(drafted.text).not.toContain(W.schoolB);
      expect(t.world.rows(route.table)).toBe(1);

      const sibling = await http.post(route.path(W.schoolB)).send(route.body());
      expect(sibling.status).toBe(403);
      expect(sibling.text).toContain('SCHOOL_RECORD.DRAFT_NOT_ALLOWED');
      expect(t.world.rows(route.table)).toBe(1);
      await t.app.close();
    },
  );
});

describe('wave a1 drafting routes refuse a support impersonation session', () => {
  it.each(
    [...SCHOOL_DRAFT_ROUTES, ...LEARNER_DRAFT_ROUTES].map((route) => [
      route.name,
      route,
    ]),
  )(
    'SR-002 FR-012 %s: an impersonated session is refused and writes nothing',
    async (_name, route) => {
      const own = await draftingApp();
      const drafted = await request(own.app.getHttpServer())
        .post(route.path(W.schoolA))
        .send(route.body());
      expect(drafted.status).toBe(201);
      expect(own.world.rows(route.table)).toBe(1);
      await own.app.close();

      const support = await draftingApp(true);
      const refused = await request(support.app.getHttpServer())
        .post(route.path(W.schoolA))
        .send(route.body());
      expect(refused.status).toBe(403);
      expect(refused.text).toMatch(
        /SCHOOL_RECORD\.DRAFT_NOT_ALLOWED|LEARNER_RECORD\.AUTHORITY\.NOT_GRANTED/,
      );
      expect(support.world.rows(route.table)).toBe(0);
      await support.app.close();
    },
  );
});

describe('wave a1 version lists refuse a support impersonation session', () => {
  it.each(
    [...SCHOOL_DRAFT_ROUTES, ...LEARNER_DRAFT_ROUTES].map((route) => [
      route.name,
      route,
    ]),
  )(
    'SR-002 FR-012 %s: the drafter reads the list in person, never impersonated',
    async (_name, route) => {
      const own = await draftingApp();
      await request(own.app.getHttpServer())
        .post(route.path(W.schoolA))
        .send(route.body())
        .expect(201);
      const listed = await request(own.app.getHttpServer()).get(
        route.path(W.schoolA),
      );
      expect(listed.status).toBe(200);
      await own.app.close();

      const support = await draftingApp(true);
      const refused = await request(support.app.getHttpServer()).get(
        route.path(W.schoolA),
      );
      expect(refused.status).toBe(403);
      expect(refused.text).toMatch(
        /SCHOOL_RECORD\.READ_NOT_ALLOWED|LEARNER_RECORD\.AUTHORITY\.NOT_GRANTED/,
      );
      await support.app.close();
    },
  );
});
