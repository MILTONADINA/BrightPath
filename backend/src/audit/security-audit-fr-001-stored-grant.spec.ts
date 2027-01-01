import type { INestApplication, Type } from '@nestjs/common';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import {
  moduleOver,
  grantWorld,
  refusals,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  type GrantWorld,
  type Row,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import {
  SECURITY_AUDIT_CAPABILITIES,
  SECURITY_AUDIT_CAPABILITY_SOURCE,
  type SecurityAuditCapabilitySource,
} from '../common/capabilities/security-audit.capabilities';
import { PrismaService } from '../prisma/prisma.service';
import { AuditModule } from './audit.module';
import { resolveSecurityAuditActor } from './security-audit-actor.helper';

/**
 * Feature 78 FR-001 (BP-AUDIT-EXPORT-001): the export is admitted by the stored
 * named grant `audit.export`, through the real routes and the real guards. Only
 * authentication (who is signed in) and the database are replaced.
 */
const CAPABILITY = 'audit.export';
const SNAPSHOT = '40000000-0000-4000-8000-000000000001';
const base = `/audit-logs/exports/${SNAPSHOT}`;

const snapshot = (organization_id: string): Row => ({
  id: SNAPSHOT,
  tenant_id: TENANT,
  organization_id,
  requested_by: PERSON,
  purpose: 'LEGAL_HOLD',
  scope_kind: 'SCHOOL',
  window_start: new Date('2026-01-01T00:00:00Z'),
  window_end: new Date('2026-02-01T00:00:00Z'),
  upper_sequence: 1,
  declared_total: 0,
  completeness: 'COMPLETE',
  policy_version: 'v1',
  manifest: {},
  manifest_digest: 'd',
  expires_at: new Date('2999-01-01T00:00:00Z'),
  created_at: new Date('2026-02-02T00:00:00Z'),
});

/** A world whose session holds a live provider second factor, or none. */
function world(secondFactor = true, school = SCHOOL): GrantWorld {
  const made = grantWorld({ audit_export_snapshots: [snapshot(school)] });
  made.db.$queryRaw = () =>
    Promise.resolve(
      secondFactor
        ? [
            {
              factor_id: randomUUID(),
              elevated_at: new Date(),
              principal_epoch: 0,
              has_verified_factor: true,
            },
          ]
        : [],
    );
  return made;
}

let app: INestApplication | undefined;
afterEach(async () => {
  await app?.close();
  app = undefined;
});

async function serve(made: GrantWorld, user: Row = {}, module?: Type) {
  app = await moduleOver(made, [module ?? AuditModule], {
    sessionId: 'session-1',
    ...user,
  });
  return request(app.getHttpServer());
}

const receipts = (made: GrantWorld) =>
  made.rows('audit_disclosure_receipts').map((row) => row.kind);

describe('feature 78 FR-001 audit export admitted by a stored grant', () => {
  it('admits a holder of only the named grant, at that school', async () => {
    const made = world();
    made.named(CAPABILITY);
    const res = await (await serve(made)).get(base);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: SNAPSHOT, organization_id: SCHOOL });
  });

  it.each(refusals(CAPABILITY))('refuses %s', async (_name, arrange) => {
    const made = world();
    arrange(made);
    const res = await (await serve(made)).get(base);
    expect([403, 404]).toContain(res.status);
  });

  it('refuses a role label without the grant and records the denial', async () => {
    const made = world();
    made
      .rows('user_roles')
      .push({ user_id: PERSON, tenant_id: TENANT, role: 'admin' });
    const res = await (await serve(made)).get(base);
    expect(res.status).toBe(403);
    expect(res.body).toMatchObject({ code: 'AUDIT.EXPORT.NOT_AUTHORIZED' });
    expect(receipts(made)).toEqual(['DENIED']);
  });

  it('never reaches a snapshot of a school where the grant is not held', async () => {
    const made = world(true, SIBLING);
    made.named(CAPABILITY);
    const res = await (await serve(made)).get(base);
    expect(res.status).toBe(404);
  });

  it('demands the second factor from a holder who has not proved one', async () => {
    const made = world(false);
    made.named(CAPABILITY);
    const res = await (await serve(made)).get(base);
    expect(res.status).toBe(403);
    expect(res.body).toMatchObject({ code: 'SECURITY.STEP_UP.REQUIRED' });
  });

  it.each([
    ['an impersonation session', { impersonationSessionId: 'i-1' }],
    ['an acting-as subject', { actorSub: randomUUID() }],
  ])('refuses %s before any grant read', async (_name, user) => {
    const made = world();
    made.named(CAPABILITY);
    made
      .rows('user_roles')
      .push({ user_id: PERSON, tenant_id: TENANT, role: 'admin' });
    const grants = made.db.access_grants as { findMany: (q: Row) => unknown };
    const read = jest.spyOn(grants, 'findMany');
    const exceptional = jest.fn().mockResolvedValue(null);
    made.db.audit_exceptional_grants = { findFirst: exceptional };
    const res = await (await serve(made, user)).get(base);
    expect(res.status).toBe(403);
    expect(exceptional).not.toHaveBeenCalled();
    // The request snapshot reads the person's schools; the capability is never asked.
    expect(JSON.stringify(read.mock.calls)).not.toContain(CAPABILITY);
  });

  it('stops a long download at the next boundary once the grant is revoked', async () => {
    const made = world();
    const grant = made.named(CAPABILITY);
    await serve(made);
    const prisma = app!.get(PrismaService);
    const actor = await resolveSecurityAuditActor(
      prisma,
      app!.get<SecurityAuditCapabilitySource>(SECURITY_AUDIT_CAPABILITY_SOURCE),
      {
        user: { sub: PERSON, tenant_id: TENANT, sessionId: 'session-1' },
        headers: {},
      },
      {
        operation: 'EXPORT',
        capability: SECURITY_AUDIT_CAPABILITIES.EXPORT,
        route: 'GET /audit-logs/exports/:id/download',
        actingSchoolId: SCHOOL,
      },
    );
    await expect(actor.revalidate?.(SCHOOL)).resolves.toBeUndefined();
    made.revoke(grant);
    await expect(actor.revalidate?.(SCHOOL)).rejects.toMatchObject({
      status: 403,
    });
  });

  it('keeps the download release-disabled for a holder', async () => {
    const made = world();
    made.named(CAPABILITY);
    class Released {}
    const module = {
      module: Released,
      imports: [AuditModule],
      providers: [
        Reflector,
        { provide: APP_GUARD, useClass: ReleaseAdmissionGuard },
      ],
    };
    app = await moduleOver(made, [module], { sessionId: 'session-1' });
    const res = await request(app.getHttpServer()).get(`${base}/download`);
    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ code: 'RELEASE.OPERATION.DISABLED' });
  });
});
