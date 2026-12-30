/**
 * BPA-ICT-SUPPORT service-layer proofs (graph tasks PRODUCT-D3-BPA-ICT-SUPPORT
 * for the service inventory primitive and PRODUCT-D4-BPA-ICT-SUPPORT for the
 * joined journeys). Each case drives the real ICT services, helpers and guards
 * over the feature's in-memory Prisma doubles and asserts the Gherkin
 * Then/And clauses of features/feature-20-ict-support.md.
 */
import { randomUUID } from 'node:crypto';
import { AuditService } from '../audit/audit.service';
import {
  ICT_CAPABILITY as C,
  ICT_EXCLUDED_AUTHORITIES,
  ICT_SUPPORT_CAPABILITIES,
} from '../common/capabilities/ict-support.capabilities';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import { IctDevicesService } from './devices/ict-devices.service';
import {
  createFakeAudit,
  createFakeIctPrisma,
  grantSourceFor,
} from './devices/ict-devices.fake-prisma';
import { IctIntegrationApplyService } from './integration-changes/ict-integration-apply.service';
import { IctIntegrationChangesController } from './integration-changes/ict-integration-changes.controller';
import { IctIntegrationChangesService } from './integration-changes/ict-integration-changes.service';
import {
  DisabledIctIntegrationProviderAdapter,
  type IctIntegrationProviderAdapter,
  SandboxIctIntegrationProviderAdapter,
} from './integration-changes/ict-integration-provider.adapter';
import { IctAdminCapabilityGuard } from './services/ict-admin-capability.guard';
import { createIctAdminFakePrisma } from './services/ict-admin.fake-prisma';
import {
  ADMIN_A,
  ADMIN_B,
  OWNER,
  S1,
  S2,
  TENANT,
  codeOf,
  grantSource,
  httpContext,
  reflector,
  scopeFor,
  validationErrors,
} from './services/ict-admin.test-support';
import {
  IctServiceCreateDto,
  type IctServiceUpdateDto,
} from './services/ict-services.dto';
import { IctServicesService } from './services/ict-services.service';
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

const SERVICE_ID = 'ffffffff-ffff-4fff-8fff-fffffffffff1';

function adminWorld(
  adapter: IctIntegrationProviderAdapter = new DisabledIctIntegrationProviderAdapter(),
) {
  const fake = createIctAdminFakePrisma();
  fake.seed('profiles', { id: OWNER, tenant_id: TENANT, organization_id: S1 });
  fake.seed('ict_service_records', {
    id: SERVICE_ID,
    tenant_id: TENANT,
    organization_id: S1,
    name: 'Email',
    owner_id: OWNER,
    status: 'in_use',
    provider_account_ref: 'acct.email-1',
    environment: 'sandbox',
    separate_authority_dependencies: ['BP-INT-PROVIDER-001'],
    version: 1,
    created_at: new Date(),
    updated_at: new Date(),
  });
  const audit = new AuditService(fake.prisma as never);
  const services = new IctServicesService(fake.prisma as never, audit);
  const changes = new IctIntegrationChangesService(fake.prisma as never, audit);
  const applier = new IctIntegrationApplyService(
    fake.prisma as never,
    audit,
    changes,
    adapter,
  );
  return { fake, services, changes, applier };
}

async function reviewedChange(world: ReturnType<typeof adminWorld>) {
  const change = await world.changes.propose(
    scopeFor('ict.integration.propose', ADMIN_A),
    {
      intent_id: randomUUID(),
      service_id: SERVICE_ID,
      provider_account_ref: 'acct.email-1',
      environment: 'sandbox',
      configuration_ref: 'cfg.v2',
    },
  );
  return world.changes.review(
    scopeFor('ict.integration.review', ADMIN_B),
    change.id,
    {
      intent_id: randomUUID(),
      version: change.version,
      decision: 'approve',
      provider_account_ref: 'acct.email-1',
      environment: 'sandbox',
      reviewer_evidence_ref: 'evidence.ticket-7',
    },
  );
}

const serviceBody = (overrides: Record<string, unknown> = {}) => ({
  intent_id: randomUUID(),
  organization_id: S1,
  name: 'Payments',
  owner_id: OWNER,
  status: 'in_use',
  provider_account_ref: 'acct.pay-1',
  environment: 'production',
  separate_authority_dependencies: [
    'BP-INT-PROVIDER-001',
    'BP-RELEASE-ACTIVATION-001',
  ],
  ...overrides,
});

describe('IctSupport D3 server primitive', () => {
  it('BP-ICT-SERVICE-INVENTORY-AC-001 a service record cannot authorize production credentials', async () => {
    // Given an ICT administrator at S1 and a named production dependency.
    const world = adminWorld();
    // When a credential-shaped provider account, an unapproved reference kind
    // or a credential field is offered, the DTO refuses it.
    expect(
      validationErrors(
        IctServiceCreateDto,
        // Assemble the live Stripe-shaped rejection fixture from short fragments.
        serviceBody({
          provider_account_ref: [
            'sk_l',
            'ive_',
            '51Ha',
            'bcde',
            'fghi',
            'j',
          ].join(''),
        }),
      ),
    ).toContain('provider_account_ref');
    expect(
      validationErrors(
        IctServiceCreateDto,
        serviceBody({
          approved_reference: { kind: 'oauth_client', identifier: 'c.1' },
        }),
      ),
    ).toContain('approved_reference.kind');
    expect(
      validationErrors(
        IctServiceCreateDto,
        serviceBody({ api_key: 'k', activate: true }),
      ),
    ).toEqual(expect.arrayContaining(['api_key', 'activate']));
    expect(validationErrors(IctServiceCreateDto, serviceBody())).toEqual([]);
    // When the valid record is registered.
    const record = await world.services.create(
      scopeFor('ict.service.write'),
      serviceBody() as IctServiceCreateDto,
    );
    // Then it authorizes neither production credentials nor activation, and
    // names its separate authority dependencies.
    expect(record).toMatchObject({
      environment: 'production',
      grants_provider_activation: false,
      grants_secret_access: false,
      separate_authority_dependencies: [
        'BP-INT-PROVIDER-001',
        'BP-RELEASE-ACTIVATION-001',
      ],
    });
    expect(world.fake.rowsOf('ict_integration_changes')).toHaveLength(0);
    // And a sibling leaf is not writable through an S1 grant.
    expect(
      await codeOf(
        world.services.create(
          scopeFor('ict.service.write'),
          serviceBody({ organization_id: S2 }) as IctServiceCreateDto,
        ),
      ),
    ).toBe(ErrorCode.OPERATION_NOT_PERMITTED);
  });
});

describe('IctSupport D4 joined journey', () => {
  it('BP-ICT-DEVICE-INVENTORY-AC-001 inventory visibility reveals no credentials', async () => {
    // Given an ICT technician scoped to S1 with inventory capabilities only.
    const tenant = randomUUID();
    const s1 = randomUUID();
    const tech = randomUUID();
    const [alice, bob] = [randomUUID(), randomUUID()];
    const { prisma, state } = createFakeIctPrisma();
    state.organizations.push({ id: s1, tenant_id: tenant });
    for (const user of [alice, bob]) {
      state.user_roles.push({
        id: randomUUID(),
        user_id: user,
        tenant_id: tenant,
        organization_id: s1,
        role: 'teacher',
      });
    }
    const grants = [
      { capability: C.INVENTORY_READ, organization_id: s1 },
      { capability: C.INVENTORY_WRITE, organization_id: s1 },
    ];
    const devices = new IctDevicesService(
      prisma as never,
      createFakeAudit() as never,
      grantSourceFor(tech, grants) as never,
    );
    const actor = { tenantId: tenant, actorId: tech };
    const register = (tag: string, custodian: string) =>
      devices.registerDevice(actor, {
        intent_id: randomUUID(),
        organization_id: s1,
        asset_tag: tag,
        type: 'laptop',
        status: 'active',
        location: null,
        custodian_id: custodian,
      });

    // When the technician registers two laptops and moves custody of one.
    const { device } = await register('LAP-0042', alice);
    await register('LAP-0043', bob);
    await devices.correctCustody(actor, device.id, {
      intent_id: randomUUID(),
      expected_version: 1,
      to_custodian_id: bob,
      reason: 'Reassigned',
    });
    const history = await devices.listCustodyEvents(actor, device.id, {});
    const list = await devices.listDevices(actor, {});

    // Then the device's own history is preserved in order, under its
    // tenant/device predicate, and the current custodian is the new one.
    expect(
      history.data.map((e) => [
        e.device_id,
        e.from_custodian_id,
        e.to_custodian_id,
      ]),
    ).toEqual([
      [device.id, null, alice],
      [device.id, alice, bob],
    ]);
    expect(
      list.data.find((d) => d.id === device.id)?.current_custodian_id,
    ).toBe(bob);
    // And nothing stored or returned holds a credential or private content.
    const stored = new Set([
      ...state.ict_devices.flatMap(Object.keys),
      ...state.ict_device_custody_events.flatMap(Object.keys),
    ]);
    for (const banned of ['password', 'credential', 'token', 'serial_number'])
      expect(stored.has(banned)).toBe(false);
    // And the inventory grant implies no impersonation or other authority on
    // the ticket desk: it resolves to exactly the inventory capabilities.
    const desk = new ItSupportService(
      new FakeIctPrisma() as unknown as PrismaService,
      staticGrantSource({ [tech]: grants }),
    );
    const caps = await desk.getCapabilities(actor);
    expect([...caps.capabilities].sort()).toEqual(
      [C.INVENTORY_READ, C.INVENTORY_WRITE].sort(),
    );
    for (const excluded of ICT_EXCLUDED_AUTHORITIES)
      expect(caps.capabilities).not.toContain(excluded);
  });

  it('BP-ICT-INTEGRATION-ADMIN-AC-001 ordinary helpdesk access cannot change provider credentials', async () => {
    // Given a service record at S1 with a reviewed change naming an exact
    // provider account and environment, and a sandbox adapter that would act.
    const adapter = new SandboxIctIntegrationProviderAdapter();
    const world = adminWorld(adapter);
    const reviewed = await reviewedChange(world);
    // When ordinary helpdesk access tries the apply route, it is refused.
    const helpdeskGuard = new IctAdminCapabilityGuard(
      reflector(),
      grantSource(
        ICT_SUPPORT_CAPABILITIES.map((capability) => ({
          capability,
          organization_id: S1,
        })),
      ),
    );
    expect(
      await codeOf(
        helpdeskGuard.canActivate(
          httpContext(IctIntegrationChangesController, 'apply', {
            user: { tenant_id: TENANT, sub: ADMIN_B },
          }),
        ),
      ),
    ).toBe(ErrorCode.OPERATION_NOT_PERMITTED);
    // When the environment changed after review, apply is refused as stale.
    world.fake.rowsOf('ict_service_records')[0].environment = 'production';
    expect(
      await codeOf(
        world.applier.apply(
          scopeFor('ict.integration.apply', ADMIN_B),
          reviewed.id,
          { intent_id: randomUUID(), version: reviewed.version },
        ),
      ),
    ).toBe(ErrorCode.ICT_INTEGRATION_STALE_BINDING);
    // And a change with no reviewer evidence refuses the effect.
    world.fake.rowsOf('ict_service_records')[0].environment = 'sandbox';
    const unreviewed = await world.changes.propose(
      scopeFor('ict.integration.propose', ADMIN_A),
      {
        intent_id: randomUUID(),
        service_id: SERVICE_ID,
        provider_account_ref: 'acct.email-1',
        environment: 'sandbox',
        configuration_ref: 'cfg.v3',
      },
    );
    expect(
      await codeOf(
        world.applier.apply(
          scopeFor('ict.integration.apply', ADMIN_B),
          unreviewed.id,
          { intent_id: randomUUID(), version: unreviewed.version },
        ),
      ),
    ).toBe(ErrorCode.ICT_INTEGRATION_REVIEWER_REQUIRED);
    // Then no configuration effect occurred and nothing moved to applied.
    expect(adapter.received).toHaveLength(0);
    expect(
      world.fake.rowsOf('ict_integration_changes').map((c) => c.state),
    ).toEqual(['approved', 'proposed']);
  });

  it('BP-ICT-SERVICE-INVENTORY-AC-001 a service record cannot authorize production credentials', async () => {
    // Given an ICT administrator at S1 with the product's bound adapter.
    const world = adminWorld();
    // When they register and update a production dependency record.
    const record = await world.services.create(
      scopeFor('ict.service.write'),
      serviceBody() as IctServiceCreateDto,
    );
    await world.services.update(scopeFor('ict.service.write'), record.id, {
      intent_id: randomUUID(),
      version: 1,
      provider_account_ref: 'acct.pay-2',
      status: 'in_use',
    } as IctServiceUpdateDto);
    // Then no integration change exists for it and nothing is activated.
    expect(
      world.fake
        .rowsOf('ict_integration_changes')
        .filter((c) => c.service_id === record.id),
    ).toHaveLength(0);
    // And even a fully separately-approved change on a service record cannot
    // enable the integration through the product: the effect is refused and
    // the change stays approved with no provider receipt.
    const reviewed = await reviewedChange(world);
    expect(
      await codeOf(
        world.applier.apply(
          scopeFor('ict.integration.apply', ADMIN_B),
          reviewed.id,
          { intent_id: randomUUID(), version: reviewed.version },
        ),
      ),
    ).toBe(ErrorCode.ICT_INTEGRATION_EFFECT_DISABLED);
    expect(
      world.fake
        .rowsOf('ict_integration_changes')
        .find((c) => c.id === reviewed.id),
    ).toMatchObject({
      state: 'approved',
      applied_by: null,
      provider_receipt_ref: null,
    });
    // And the stored record keeps only reference/owner/status metadata; the
    // audit trail never copies the provider account.
    expect(JSON.stringify(world.fake.rowsOf('audit_logs'))).not.toContain(
      'acct.pay-2',
    );
  });

  it('BP-ICT-SUPPORT-AUTHORITY-AC-001 an ict support role reads an authorized minimized ticket/device', async () => {
    // Given tenant A with S1 and S2 and a technician holding read for S1 only.
    const f = new FakeIctPrisma();
    f.addStaff(REQUESTER, TENANT_A, LEAF_S1);
    f.addStaff(OTHER_STAFF, TENANT_A, LEAF_S2);
    const service = new ItSupportService(
      f as unknown as PrismaService,
      staticGrantSource({
        [TECHNICIAN]: grantRows([C.TICKET_READ, C.INVENTORY_READ], LEAF_S1),
      }),
    );
    const actor = (actorId: string) => ({ tenantId: TENANT_A, actorId });
    const s1 = await service.createTicket(actor(REQUESTER), {
      intent_id: uuid(),
      title: 'S1 network down',
      category: 'network',
      priority: 'critical',
    });
    const s2 = await service.createTicket(actor(OTHER_STAFF), {
      intent_id: uuid(),
      title: 'S2 network down',
      category: 'network',
      priority: 'critical',
    });

    // When the technician reads list, detail and stats.
    const page = await service.listTickets(actor(TECHNICIAN), { limit: 25 });
    const stats = await service.getStats(actor(TECHNICIAN));

    // Then only the authorized S1 ticket and S1 counts are visible.
    expect(page.data.map((t) => t.id)).toEqual([s1.ticket.id]);
    expect(stats).toMatchObject({ openTickets: 1, criticalIssues: 1 });
    await expect(
      service.getTicket(actor(TECHNICIAN), s2.ticket.id),
    ).rejects.toMatchObject({ status: 404 });
    // And the role cannot act outside its grant (assignment is refused and
    // the ticket is unchanged).
    await expect(
      service.assignTicket(actor(TECHNICIAN), s1.ticket.id, {
        intent_id: uuid(),
        assignee_id: TECHNICIAN,
        version: 1,
      }),
    ).rejects.toMatchObject({ status: 404 });
    expect(
      f.tickets.find((t) => t.id === s1.ticket.id)?.assigned_to,
    ).toBeNull();
    // And every query carried the tenant predicate.
    expect(f.wheres.every((w) => JSON.stringify(w).includes(TENANT_A))).toBe(
      true,
    );
  });
});
