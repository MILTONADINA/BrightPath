/**
 * Feature 33: an incident belongs to the school recorded on it, not to the
 * school its reporter works at now; a round records no school, so a caller
 * held to one school reads none (PROVISIONAL, supervisor ruling pending).
 */
import { Logger, type INestApplication } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import request from 'supertest';
import {
  grantWorld,
  moduleOver,
  PERSON,
  SCHOOL,
  TENANT,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { listIncidentsInScope } from './security-record-scope.helper';
import { SecurityOpsModule } from './security-ops.module';

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => jest.restoreAllMocks());

describe('incident summaries of a school-scoped reader', () => {
  it('filters on the school of the record in both the page and the count', async () => {
    const $queryRaw = jest.fn((_query: Prisma.Sql) => Promise.resolve([]));
    await listIncidentsInScope(
      { $queryRaw, profiles: {} } as never,
      TENANT,
      { tenantWide: false, organizationIds: [SCHOOL] },
      1,
      25,
    );
    expect($queryRaw).toHaveBeenCalledTimes(2);
    for (const [query] of $queryRaw.mock.calls) {
      expect(query.sql).toContain('incident.organization_id IN (');
      expect(query.sql).not.toContain('reporter.organization_id');
      expect(query.values).toContain(SCHOOL);
    }
  });
});

describe('round reads of a school-scoped reader', () => {
  let app: INestApplication | undefined;
  afterEach(async () => {
    await app?.close();
  });

  it.each(['/security-ops/rounds', '/security-ops/rounds/today'])(
    '%s is refused to a role-label officer with the stored grant',
    async (url) => {
      const w = grantWorld({
        profiles: [
          {
            id: PERSON,
            tenant_id: TENANT,
            organization_id: SCHOOL,
            status: 'active',
            archived_at: null,
          },
        ],
        user_roles: [
          {
            id: PERSON,
            user_id: PERSON,
            tenant_id: TENANT,
            organization_id: SCHOOL,
            role: 'security',
          },
        ],
      });
      w.named('security.round.record');
      app = await moduleOver(w, [SecurityOpsModule]);
      const refused = await request(app.getHttpServer()).get(url).expect(403);
      expect(refused.body).toMatchObject({
        code: 'SECURITY_ROUND_SCHOOL_UNDECIDED',
      });
    },
  );
});
