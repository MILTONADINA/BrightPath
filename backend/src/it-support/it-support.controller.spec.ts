/**
 * BPA-ICT-SUPPORT D3 server primitives at the HTTP boundary (graph task
 * PRODUCT-D3-BPA-ICT-SUPPORT). Each case calls the real controllers with a
 * verified-session request, the real services and guards, and the feature's
 * in-memory Prisma doubles, and asserts the Gherkin Then/And clauses.
 */
import { randomUUID } from 'node:crypto';
import {
  ICT_CAPABILITY as C,
  ICT_SUPPORT_CAPABILITIES,
  type IctGrantRow,
} from '../common/capabilities/ict-support.capabilities';
import { ErrorCode } from '../common/errors/error-codes';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import type { PrismaService } from '../prisma/prisma.service';
import { IctDevicesController } from './devices/ict-devices.controller';
import { ICT_DEVICE_SELECT } from './devices/ict-devices-projection.helper';
import { IctDevicesService } from './devices/ict-devices.service';
import {
  createFakeAudit,
  createFakeIctPrisma,
  grantSourceFor,
} from './devices/ict-devices.fake-prisma';
import { IctIntegrationChangesController } from './integration-changes/ict-integration-changes.controller';
import {
  IctAdminCapabilityGuard,
  type IctAdminScopedRequest,
} from './services/ict-admin-capability.guard';
import {
  ADMIN_A,
  S1 as ADMIN_S1,
  TENANT as ADMIN_TENANT,
  codeOf,
  grantSource,
  httpContext,
  reflector,
} from './services/ict-admin.test-support';
import { ItSupportController } from './it-support.controller';
import { ItSupportService } from './it-support.service';
import {
  FakeIctPrisma,
  LEAF_S1,
  LEAF_S2,
  OTHER_STAFF,
  REQUESTER,
  TECHNICIAN,
  TENANT_A,
  grantRows,
  staticGrantSource,
  uuid,
} from './tickets/ict-ticket-test.fixture';

jest.mock('../common/tenant-timezone.util', () => ({
  resolveTenantTimezone: jest.fn().mockResolvedValue('UTC'),
  tenantDayStartUtc: jest.fn().mockReturnValue(new Date(0)),
}));

const requestFor = (tenantId: string, sub: string) =>
  ({ user: { tenant_id: tenantId, sub } }) as unknown as AuthenticatedRequest;

const FORBIDDEN_NAMES = [
  'secret',
  'imperson',
  'recover',
  'password',
  'credential',
  'activate',
  'deploy',
];

function controllerMethodNames(cls: { prototype: object }): string {
  return Object.getOwnPropertyNames(cls.prototype).join(' ').toLowerCase();
}

describe('IctSupport D3 server primitive', () => {
  it('BP-ICT-DEVICE-INVENTORY-AC-001 inventory visibility reveals no credentials', async () => {
    // Given an ICT technician scoped to S1 and an unregistered laptop.
    const tenant = randomUUID();
    const s1 = randomUUID();
    const s2 = randomUUID();
    const tech = randomUUID();
    const staff = randomUUID();
    const { prisma, state } = createFakeIctPrisma();
    state.organizations.push(
      { id: s1, tenant_id: tenant },
      { id: s2, tenant_id: tenant },
    );
    state.user_roles.push({
      id: randomUUID(),
      user_id: staff,
      tenant_id: tenant,
      organization_id: s1,
      role: 'teacher',
    });
    const controller = new IctDevicesController(
      new IctDevicesService(
        prisma as never,
        createFakeAudit() as never,
        grantSourceFor(tech, [
          { capability: C.INVENTORY_READ, organization_id: s1 },
          { capability: C.INVENTORY_WRITE, organization_id: s1 },
        ]) as never,
      ),
    );
    state.ict_devices.push({
      id: randomUUID(),
      tenant_id: tenant,
      organization_id: s2,
      asset_tag: 'S2-TAB',
      type: 'tablet',
      status: 'active',
      version: 1,
      created_at: new Date(),
      updated_at: new Date(),
      serial_number: 'S2-SERIAL-SECRET',
    });
    const req = requestFor(tenant, tech);

    // When the technician registers it and corrects its custody.
    const registered = await controller.registerDevice(
      req,
      {
        intent_id: randomUUID(),
        organization_id: s1,
        asset_tag: 'LAP-0042',
        type: 'laptop',
        status: 'active',
        location: null,
        custodian_id: staff,
      },
      'idem-1',
    );
    await controller.correctCustody(
      req,
      registered.device.id,
      {
        intent_id: randomUUID(),
        expected_version: 1,
        to_custodian_id: null,
        reason: 'Returned to store',
      },
      'idem-2',
    );
    const list = await controller.listDevices(req, { limit: 25 });
    const history = await controller.listCustodyEvents(
      req,
      registered.device.id,
      {},
    );

    // Then the visible inventory is the S1 device, minimized, with no
    // credential or private device content.
    expect(list.data.map((d) => d.asset_tag)).toEqual(['LAP-0042']);
    expect(Object.keys(list.data[0]).sort()).toEqual(
      Object.keys(ICT_DEVICE_SELECT).sort(),
    );
    expect(JSON.stringify(list)).not.toContain('S2-SERIAL-SECRET');
    // And the controller exposes no impersonation/credential route.
    const names = controllerMethodNames(IctDevicesController);
    for (const forbidden of FORBIDDEN_NAMES)
      expect(names).not.toContain(forbidden);
    // And changed custody preserves history under the current predicate.
    expect(
      history.data.map((e) => [e.from_custodian_id, e.to_custodian_id]),
    ).toEqual([
      [null, staff],
      [staff, null],
    ]);
    expect(list.data[0].current_custodian_id).toBeNull();
  });

  it('BP-ICT-INTEGRATION-ADMIN-AC-001 ordinary helpdesk access cannot change provider credentials', async () => {
    // Given an actor holding the full ordinary helpdesk capability set at S1.
    const helpdesk: IctGrantRow[] = ICT_SUPPORT_CAPABILITIES.map(
      (capability) => ({ capability, organization_id: ADMIN_S1 }),
    );
    const admit = async (route: string, grants: IctGrantRow[]) => {
      const request = {
        user: { tenant_id: ADMIN_TENANT, sub: ADMIN_A },
      } as unknown as IctAdminScopedRequest;
      const guard = new IctAdminCapabilityGuard(
        reflector(),
        grantSource(grants),
      );
      const code = await codeOf(
        guard.canActivate(
          httpContext(IctIntegrationChangesController, route, request),
        ),
      );
      return { code, request };
    };
    // When it calls the propose/review/apply routes.
    for (const route of ['propose', 'review', 'apply']) {
      const { code, request } = await admit(route, helpdesk);
      // Then each is refused and no admin scope reaches the controller.
      expect(code).toBe(ErrorCode.OPERATION_NOT_PERMITTED);
      expect(request.ictAdminScope).toBeUndefined();
    }
    // And the controller itself refuses a request with no guard-attached scope.
    const controller = new IctIntegrationChangesController(
      {} as never,
      { apply: jest.fn() } as never,
    );
    expect(
      await codeOf(
        Promise.resolve().then(() =>
          controller.apply(
            { user: { tenant_id: ADMIN_TENANT, sub: ADMIN_A } } as never,
            randomUUID(),
            randomUUID(),
            undefined,
            { intent_id: randomUUID(), version: 1 },
          ),
        ),
      ),
    ).toBe(ErrorCode.OPERATION_NOT_PERMITTED);
    // While the exact, separately granted apply capability is admitted.
    const exact = await admit('apply', [
      { capability: C.INTEGRATION_APPLY, organization_id: ADMIN_S1 },
    ]);
    expect(exact.code).toBe('no-error');
    expect(exact.request.ictAdminScope).toMatchObject({
      capability: C.INTEGRATION_APPLY,
      organizationIds: [ADMIN_S1],
    });
  });

  it('BP-ICT-SUPPORT-AUTHORITY-AC-001 an ict support role reads an authorized minimized ticket/device', async () => {
    // Given tenant A with S1 and S2 and a technician granted read for S1 only.
    const f = new FakeIctPrisma();
    f.addStaff(REQUESTER, TENANT_A, LEAF_S1);
    f.addStaff(OTHER_STAFF, TENANT_A, LEAF_S2);
    const service = new ItSupportService(
      f as unknown as PrismaService,
      staticGrantSource({
        [TECHNICIAN]: grantRows([C.TICKET_READ, C.INVENTORY_READ], LEAF_S1),
      }),
    );
    const controller = new ItSupportController(service);
    const s1 = await controller.createTicket(requestFor(TENANT_A, REQUESTER), {
      intent_id: uuid(),
      title: 'S1 projector',
      category: 'hardware',
      priority: 'low',
    });
    const s2 = await controller.createTicket(
      requestFor(TENANT_A, OTHER_STAFF),
      {
        intent_id: uuid(),
        title: 'S2 printer',
        category: 'hardware',
        priority: 'low',
      },
    );
    const tech = requestFor(TENANT_A, TECHNICIAN);

    // When the technician reads through the controller.
    const page = await controller.listTickets(tech, { limit: 25 });
    const caps = await controller.getCapabilities(tech);

    // Then only the authorized S1 ticket is visible, minimized.
    expect(page.data.map((t) => t.id)).toEqual([s1.ticket.id]);
    expect(page.data[0]).not.toHaveProperty('tenant_id');
    expect(page.data[0]).not.toHaveProperty('intent_id');
    await expect(
      controller.getTicket(tech, s2.ticket.id),
    ).rejects.toMatchObject({ status: 404 });
    // And the role holds exactly its grants: no secret, impersonation,
    // recovery or production authority, and no such route exists.
    expect([...caps.capabilities].sort()).toEqual(
      [C.INVENTORY_READ, C.TICKET_READ].sort(),
    );
    const names = controllerMethodNames(ItSupportController);
    for (const forbidden of FORBIDDEN_NAMES)
      expect(names).not.toContain(forbidden);
    // And an operation outside the grant (closing) is refused.
    await expect(
      controller.changeTicketStatus(tech, s1.ticket.id, {
        intent_id: uuid(),
        status: 'closed',
        version: 1,
      }),
    ).rejects.toMatchObject({ status: 404 });
  });
});
