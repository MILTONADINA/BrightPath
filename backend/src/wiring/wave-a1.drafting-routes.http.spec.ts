/**
 * Feature 62 SR-002, SR-007 and feature 03 FR-012 at the HTTP routes of wave
 * a1: the caller never names the school in a request body.
 */
import request from 'supertest';
import { W } from '../departments/school-records/school-record-world.spec-helper';
import {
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
