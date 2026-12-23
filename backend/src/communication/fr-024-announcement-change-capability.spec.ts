/**
 * features/feature-09 FR-024: every send step is authorized by an explicit
 * capability, never a role label. PATCH /communication/announcements/:id can
 * publish, unpublish, retarget the audience and rewrite the content of an
 * announcement, and DELETE retracts it; both were authorized by the ADMIN and
 * PRINCIPAL role labels alone, while the create route already required
 * communication.broadcast.send. Both now require that same capability through
 * CommCapabilityRouteGuard (deny by default, no role matrix, no send slot).
 *
 * FR-024 carries no registered requirement id (feature 09 decision 2026-11-27,
 * SUMMARY ROW IDS), so these titles say NOT_PROVEN and credit no row.
 */
import { ForbiddenException, type Type } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { CommunicationAnnouncementsController } from './communication-announcements.controller';
import { CommunicationController } from './communication.controller';
import {
  COMM_ROUTE_CAPABILITY_KEY,
  CommCapabilityRouteGuard,
  CommSendPermissionGuard,
} from './comm-send-permission.guard';
import {
  COMM_CAPABILITY_NOT_GRANTED,
  DenyAllCommCapabilityGrants,
  type CommCapabilityGrantSource,
  type CommCapabilityRequest,
} from './outbox/comm-capability-grants';

const TENANT = '11111111-1111-4111-8111-111111111111';
const OTHER_TENANT = '99999999-9999-4999-8999-999999999999';
const ACTOR = '22222222-2222-4222-8222-222222222222';
const SCHOOL = '33333333-3333-4333-8333-333333333333';
const NO_ID =
  'NOT_PROVEN (FR-024 carries no registered requirement id: feature 09 decision 2026-11-27)';

type Handler = (...args: never[]) => unknown;
const proto = CommunicationAnnouncementsController.prototype;
const CHANGE_ROUTES: Array<[string, Handler]> = [
  ['PATCH announcements/:id', proto.updateAnnouncement],
  ['DELETE announcements/:id', proto.deleteAnnouncement],
];

class RecordingGrants implements CommCapabilityGrantSource {
  readonly asked: CommCapabilityRequest[] = [];
  constructor(private readonly answer: boolean | Error) {}
  isGranted(request: CommCapabilityRequest): Promise<boolean> {
    this.asked.push(request);
    if (this.answer instanceof Error) return Promise.reject(this.answer);
    return Promise.resolve(this.answer);
  }
}

function adminRequest(
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    user: { sub: ACTOR, tenant_id: TENANT, role: 'admin' },
    authorizedRoles: ['admin', 'principal'],
    authorizedRoleRows: [{ role: 'admin', organization_id: SCHOOL }],
    organizationScope: { tenantWide: false, organizationIds: [SCHOOL] },
    body: { is_published: true, target_audience: 'all' },
    params: { id: SCHOOL },
    ...overrides,
  };
}

function run(
  grants: CommCapabilityGrantSource,
  handler: Handler,
  request: Record<string, unknown>,
  controller: Type = CommunicationAnnouncementsController,
): Promise<boolean> {
  // FR-073: the edited message has no recipient outside the school.
  const store = { message_recipients: { findMany: () => Promise.resolve([]) } };
  const guard = new CommCapabilityRouteGuard(
    new Reflector(),
    grants,
    store as never,
  );
  const context = new ExecutionContextHost([request], controller, handler);
  return guard.canActivate(context);
}

function guardsOf(handler: Handler): unknown[] {
  const guards: unknown = Reflect.getMetadata(GUARDS_METADATA, handler);
  return Array.isArray(guards) ? guards : [];
}

describe(`feature-09 FR-024 announcement change routes need communication.broadcast.send ${NO_ID}`, () => {
  it.each(CHANGE_ROUTES)(
    `FR-024 %s is wired to the capability route guard with the broadcast capability ${NO_ID}`,
    (_route, handler) => {
      expect(guardsOf(handler)).toContain(CommCapabilityRouteGuard);
      expect(Reflect.getMetadata(COMM_ROUTE_CAPABILITY_KEY, handler)).toBe(
        'communication.broadcast.send',
      );
      // The same capability the create route asks through its send guard.
      expect(guardsOf(proto.createAnnouncement)).toContain(
        CommSendPermissionGuard,
      );
    },
  );

  it.each(CHANGE_ROUTES)(
    `FR-024 %s refuses an ADMIN/PRINCIPAL role label without a grant (deny by default) ${NO_ID}`,
    async (_route, handler) => {
      await expect(
        run(new DenyAllCommCapabilityGrants(), handler, adminRequest()),
      ).rejects.toThrow(new ForbiddenException(COMM_CAPABILITY_NOT_GRANTED));
    },
  );

  it(`FR-024 a granted change asks for the caller's own tenant and single school, ignoring any body identity ${NO_ID}`, async () => {
    const grants = new RecordingGrants(true);
    const request = adminRequest({
      body: { tenant_id: OTHER_TENANT, created_by: SCHOOL, title: 't' },
    });
    await expect(run(grants, proto.updateAnnouncement, request)).resolves.toBe(
      true,
    );
    expect(grants.asked).toEqual([
      {
        tenantId: TENANT,
        organizationId: SCHOOL,
        actorId: ACTOR,
        capability: 'communication.broadcast.send',
      },
    ]);
  });

  it(`FR-024 a tenant-wide actor is asked for a tenant-wide grant (no school) ${NO_ID}`, async () => {
    const grants = new RecordingGrants(true);
    const request = adminRequest({
      organizationScope: { tenantWide: true, organizationIds: [] },
    });
    await expect(run(grants, proto.deleteAnnouncement, request)).resolves.toBe(
      true,
    );
    expect(grants.asked[0]?.organizationId).toBeNull();
  });

  it(`FR-024 the guard-attached tenant and the userId claim identify the actor when sub is absent ${NO_ID}`, async () => {
    const grants = new RecordingGrants(true);
    const request = adminRequest({ user: { userId: ACTOR }, tenantId: TENANT });
    await expect(run(grants, proto.updateAnnouncement, request)).resolves.toBe(
      true,
    );
    expect(grants.asked[0]).toMatchObject({ tenantId: TENANT, actorId: ACTOR });
  });

  it.each([
    ['no tenant', { user: { sub: ACTOR } }],
    ['no actor', { user: { tenant_id: TENANT } }],
  ])(
    `FR-024 refuses a session with %s before asking any grant source ${NO_ID}`,
    async (_case, overrides) => {
      const grants = new RecordingGrants(true);
      await expect(
        run(grants, proto.updateAnnouncement, adminRequest(overrides)),
      ).rejects.toThrow(COMM_CAPABILITY_NOT_GRANTED);
      expect(grants.asked).toHaveLength(0);
    },
  );

  it(`FR-024 a failing grant source refuses the change ${NO_ID}`, async () => {
    const grants = new RecordingGrants(new Error('grant store down'));
    await expect(
      run(grants, proto.deleteAnnouncement, adminRequest()),
    ).rejects.toThrow(COMM_CAPABILITY_NOT_GRANTED);
    expect(grants.asked).toHaveLength(1);
  });

  it(`FR-024 the guard refuses a route that names no capability (wiring defect) ${NO_ID}`, async () => {
    const grants = new RecordingGrants(true);
    await expect(
      run(grants, proto.getAnnouncements, adminRequest()),
    ).rejects.toThrow(COMM_CAPABILITY_NOT_GRANTED);
    expect(grants.asked).toHaveLength(0);
  });

  it(`FR-024 editing a sent legacy message (PATCH messages/:id) needs communication.message.send, not a role label ${NO_ID}`, async () => {
    const edit = CommunicationController.prototype.updateMessage;
    expect(guardsOf(edit)).toContain(CommCapabilityRouteGuard);
    await expect(
      run(
        new DenyAllCommCapabilityGrants(),
        edit,
        adminRequest(),
        CommunicationController,
      ),
    ).rejects.toThrow(COMM_CAPABILITY_NOT_GRANTED);
    const grants = new RecordingGrants(true);
    await expect(
      run(grants, edit, adminRequest(), CommunicationController),
    ).resolves.toBe(true);
    expect(grants.asked).toEqual([
      {
        tenantId: TENANT,
        organizationId: SCHOOL,
        actorId: ACTOR,
        capability: 'communication.message.send',
      },
    ]);
  });
});
