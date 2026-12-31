/**
 * Feature 30 FR-073, feature 33 (PROVISIONAL): an invited staff member's
 * profile names no school. The security routes then take the school from the
 * caller's own live security grant, and refuse when two or more schools hold
 * one. Only the database and the session are replaced; no `user_roles` row
 * exists for anyone.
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
} from '../auth/role-grants/named-grant-route.spec-helper';
import { ROLE_CAPABILITIES } from '../auth/role-grants/first-school-role.catalogue';
import { SecurityGovernanceModule } from './security-governance.module';

const CAPABILITY = 'security.visitor.record';
const URL = '/security-ops/entry-procedures/drafts';
const BODY = {
  intent_id: '40000000-0000-4000-8000-000000000001',
  reason: 'gate review',
  required_fields: ['phone'],
  retention_class: 'visitor-standard',
  day_boundary_minutes: 0,
};

/** PERSON accepted an invitation: a live profile that names no school. */
function invited(): GrantWorld {
  const w = grantWorld({
    profiles: [
      {
        id: PERSON,
        tenant_id: TENANT,
        organization_id: null,
        status: 'active',
        archived_at: null,
      },
    ],
  });
  w.db.$queryRaw = () =>
    Promise.resolve([{ epoch_ms: Date.now(), isolation: 'read committed' }]);
  return w;
}

const teachingAt = (w: GrantWorld, organization_id: string) =>
  w.grant({
    organization_id,
    role: 'teacher',
    operations: [...ROLE_CAPABILITIES.teacher],
  });

describe('security routes for invited staff with no profile school', () => {
  let app: INestApplication | undefined;
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  const draft = async (w: GrantWorld, user: Record<string, unknown> = {}) => {
    app = await moduleOver(w, [SecurityGovernanceModule], {
      sub: PERSON,
      ...user,
    });
    return request(app.getHttpServer()).post(URL).send(BODY);
  };

  it('a holder drafts at the school of their own grant', async () => {
    const w = invited();
    w.named(CAPABILITY);
    const response = await draft(w);
    expect(response.status).toBe(201);
    const drafts = w.db.audit_logs as { rows: { school_id?: string }[] };
    expect(drafts.rows.map((row) => row.school_id)).toEqual([SCHOOL]);
    expect(w.rows('user_roles')).toEqual([]);
  });

  it.each<[string, (w: GrantWorld) => unknown]>([
    ['no grant', () => undefined],
    [
      'grants at two schools',
      (w) => {
        w.named(CAPABILITY);
        teachingAt(w, SIBLING);
        w.named(CAPABILITY, { organization_id: SIBLING });
      },
    ],
    [
      'a grant of another tenant',
      (w) => w.named(CAPABILITY, { tenant_id: OTHER_TENANT }),
    ],
    ['a revoked grant', (w) => w.revoke(w.named(CAPABILITY))],
    [
      'a grant at a school where they are not staff',
      (w) => w.named(CAPABILITY, { organization_id: SIBLING }),
    ],
  ])('refuses %s', async (_label, arrange) => {
    const w = invited();
    arrange(w);
    const response = await draft(w);
    expect(response.status).toBe(403);
    expect((response.body as { code: string }).code).toMatch(
      /^SECURITY\.(SCOPE\.SCHOOL_REQUIRED|CAPABILITY\.REQUIRED)$/,
    );
  });

  it('refuses a support session', async () => {
    const w = invited();
    w.named(CAPABILITY);
    const response = await draft(w, {
      actorSub: '30000000-0000-4000-8000-000000000009',
      impersonationSessionId: '50000000-0000-4000-8000-000000000001',
    });
    expect(response.status).toBe(403);
  });
});
