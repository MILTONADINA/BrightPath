import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Request } from 'express';
import { SecurityWriteController } from './security-write.controller';
import { SecurityWriteService } from './security-write.service';
import { SecurityService } from './security.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  A1,
  A2,
  B1,
  TENANT_A,
  TENANT_B,
  fakePrisma,
  type Row,
} from '../common/tenancy/g6-3-fake-prisma.spec-helper';

/**
 * AZ-010 (authz plan F-5): POST /security/audit-events/:eventId/resolve must
 * apply the route-authorizing school scope, not only tenant_id. The fake
 * Prisma applies the real `where` to seeded rows (service_role bypasses RLS).
 */
const ADMIN_A1 = 'admin-a1@example.test';
const ADMIN_TW = 'admin-tenant-wide@example.test';
const ADMIN_B = 'admin-b1@example.test';
const SUBJECT_A1 = 'subject-a1@example.test';
const SUBJECT_A2 = 'subject-a2@example.test';
const SUBJECT_B1 = 'subject-b1@example.test';
const EV_A1 = 'event-a1';
const EV_A2 = 'event-a2';
const EV_UNATTRIBUTED = 'event-a-unattributed';
const EV_B1 = 'event-b1';

const event = (id: string, tenant: string, user: string | null): Row => ({
  id,
  tenant_id: tenant,
  user_id: user,
  event_type: 'login_failed',
  resolved: false,
  resolved_at: null,
  resolved_by: null,
});

function seed() {
  return {
    profiles: [
      { id: ADMIN_A1, tenant_id: TENANT_A, organization_id: A1 },
      { id: ADMIN_TW, tenant_id: TENANT_A, organization_id: null },
      { id: ADMIN_B, tenant_id: TENANT_B, organization_id: B1 },
      { id: SUBJECT_A1, tenant_id: TENANT_A, organization_id: A1 },
      { id: SUBJECT_A2, tenant_id: TENANT_A, organization_id: A2 },
      { id: SUBJECT_B1, tenant_id: TENANT_B, organization_id: B1 },
    ],
    security_audit_events: [
      event(EV_A1, TENANT_A, SUBJECT_A1),
      event(EV_A2, TENANT_A, SUBJECT_A2),
      event(EV_UNATTRIBUTED, TENANT_A, null),
      event(EV_B1, TENANT_B, SUBJECT_B1),
    ],
  };
}

const SCHOOL_A1: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: [A1],
};
const TENANT_WIDE: ActorOrganizationScope = {
  tenantWide: true,
  organizationIds: [],
};

function requestFor(
  sub: string,
  tenant: string,
  organizationScope: ActorOrganizationScope | undefined,
): Request {
  const req: Request = Object.assign(Object.create(null), {
    user: { sub, tenant_id: tenant },
    organizationScope,
  });
  return req;
}

async function harness() {
  const tables = seed();
  const { prisma } = fakePrisma(tables);
  const module = await Test.createTestingModule({
    controllers: [SecurityWriteController],
    providers: [
      SecurityWriteService,
      { provide: PrismaService, useValue: prisma },
      { provide: SecurityService, useValue: {} },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(RolesGuard)
    .useValue({ canActivate: () => true })
    .compile();
  const controller = module.get(SecurityWriteController);
  const row = (id: string) =>
    tables.security_audit_events.find((r) => r.id === id);
  return { controller, row };
}

async function notFoundMessage(promise: Promise<unknown>): Promise<string> {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(NotFoundException);
  return error instanceof NotFoundException ? error.message : '';
}

describe('AZ-010 security audit-event resolve is school scoped', () => {
  it('AZ-010: school-A admin cannot resolve a school-B audit event (same not-found as unknown id, no row change)', async () => {
    const { controller, row } = await harness();
    const req = requestFor(ADMIN_A1, TENANT_A, SCHOOL_A1);

    const crossSchool = await notFoundMessage(
      controller.resolveAuditEvent(req, EV_A2),
    );
    const unknown = await notFoundMessage(
      controller.resolveAuditEvent(req, 'event-does-not-exist'),
    );

    expect(crossSchool).toBe(unknown);
    expect(row(EV_A2)).toMatchObject({
      resolved: false,
      resolved_at: null,
      resolved_by: null,
    });
  });

  it('AZ-010: school-A admin cannot resolve an unattributed (tenant-level) event', async () => {
    const { controller, row } = await harness();
    await notFoundMessage(
      controller.resolveAuditEvent(
        requestFor(ADMIN_A1, TENANT_A, SCHOOL_A1),
        EV_UNATTRIBUTED,
      ),
    );
    expect(row(EV_UNATTRIBUTED)).toMatchObject({
      resolved: false,
      resolved_by: null,
    });
  });

  it('AZ-010: a missing organization scope fails closed', async () => {
    const { controller, row } = await harness();
    await notFoundMessage(
      controller.resolveAuditEvent(
        requestFor(ADMIN_A1, TENANT_A, undefined),
        EV_A1,
      ),
    );
    expect(row(EV_A1)).toMatchObject({ resolved: false, resolved_by: null });
  });

  it('AZ-010: a tenant-wide admin of tenant A cannot resolve a tenant-B event', async () => {
    const { controller, row } = await harness();
    await notFoundMessage(
      controller.resolveAuditEvent(
        requestFor(ADMIN_TW, TENANT_A, TENANT_WIDE),
        EV_B1,
      ),
    );
    expect(row(EV_B1)).toMatchObject({ resolved: false, resolved_by: null });
  });

  it('AZ-010 admit: a same-school admin resolves its own school event', async () => {
    const { controller, row } = await harness();
    const result = await controller.resolveAuditEvent(
      requestFor(ADMIN_A1, TENANT_A, SCHOOL_A1),
      EV_A1,
    );
    expect(result).toMatchObject({ id: EV_A1, resolved_by: ADMIN_A1 });
    expect(row(EV_A1)).toMatchObject({ resolved: true, resolved_by: ADMIN_A1 });
    expect(row(EV_A1)?.resolved_at).toBeInstanceOf(Date);
  });

  it('AZ-010 admit: a tenant-wide admin resolves any school event and an unattributed event', async () => {
    const { controller, row } = await harness();
    const req = requestFor(ADMIN_TW, TENANT_A, TENANT_WIDE);
    await controller.resolveAuditEvent(req, EV_A2);
    await controller.resolveAuditEvent(req, EV_UNATTRIBUTED);
    expect(row(EV_A2)).toMatchObject({ resolved: true, resolved_by: ADMIN_TW });
    expect(row(EV_UNATTRIBUTED)).toMatchObject({
      resolved: true,
      resolved_by: ADMIN_TW,
    });
  });
});
