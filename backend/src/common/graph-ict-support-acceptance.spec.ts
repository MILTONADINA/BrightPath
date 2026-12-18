/**
 * BPA-ICT-SUPPORT D5 acceptance (features/feature-20-ict-support.md, graph
 * task PRODUCT-D5-BPA-ICT-SUPPORT). Each case runs one Gherkin scenario end to
 * end through the real DTO contracts, guards and services over the feature's
 * in-memory Prisma doubles, adds the scenario's adverse cases (sibling leaf,
 * foreign tenant, replay, stale version, reviewer separation, wildcard
 * grants) and asserts the Then/And clauses. It infers no deployment or
 * production success.
 */
import { randomUUID } from 'node:crypto';
import { HttpException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import {
  ICT_CAPABILITY as C,
  ICT_SUPPORT_CAPABILITIES,
} from './capabilities/ict-support.capabilities';
import { ErrorCode } from './errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import {
  IctDeviceCustodyCorrectionDto,
  IctDeviceRegisterDto,
} from '../it-support/devices/dto/ict-devices.dto';
import { IctDevicesService } from '../it-support/devices/ict-devices.service';
import {
  createFakeAudit,
  createFakeIctPrisma,
  grantSourceFor,
} from '../it-support/devices/ict-devices.fake-prisma';
import { IctIntegrationApplyService } from '../it-support/integration-changes/ict-integration-apply.service';
import { IctIntegrationChangesController } from '../it-support/integration-changes/ict-integration-changes.controller';
import { IctIntegrationChangesService } from '../it-support/integration-changes/ict-integration-changes.service';
import { SandboxIctIntegrationProviderAdapter } from '../it-support/integration-changes/ict-integration-provider.adapter';
import { IctAdminCapabilityGuard } from '../it-support/services/ict-admin-capability.guard';
import { createIctAdminFakePrisma } from '../it-support/services/ict-admin.fake-prisma';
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
} from '../it-support/services/ict-admin.test-support';
import {
  type IctServiceCreateDto,
  IctServiceUpdateDto,
} from '../it-support/services/ict-services.dto';
import { IctServicesService } from '../it-support/services/ict-services.service';
import { ItSupportService } from '../it-support/it-support.service';
import {
  FakeIctPrisma,
  LEAF_S1,
  LEAF_S2,
  OTHER_STAFF,
  REQUESTER,
  TECHNICIAN,
  TENANT_A,
  TENANT_B,
  grantRows,
  staticGrantSource,
  uuid,
} from '../it-support/tickets/ict-ticket-test.fixture';

jest.mock('./tenant-timezone.util', () => ({
  resolveTenantTimezone: jest.fn().mockResolvedValue('UTC'),
  tenantDayStartUtc: jest.fn().mockReturnValue(new Date(0)),
}));

const SERVICE_ID = 'ffffffff-ffff-4fff-8fff-fffffffffff1';

async function statusOf(promise: Promise<unknown>): Promise<number | null> {
  try {
    await promise;
    return null;
  } catch (error) {
    return error instanceof HttpException ? error.getStatus() : -1;
  }
}

function adminWorld() {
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
  const adapter = new SandboxIctIntegrationProviderAdapter();
  const changes = new IctIntegrationChangesService(fake.prisma as never, audit);
  const applier = new IctIntegrationApplyService(
    fake.prisma as never,
    audit,
    changes,
    adapter,
  );
  const services = new IctServicesService(fake.prisma as never, audit);
  return { fake, adapter, changes, applier, services };
}

describe('IctSupport acceptance', () => {
  it('BP-ICT-DEVICE-INVENTORY-AC-001 inventory visibility reveals no credentials', async () => {
    // Given an ICT technician scoped to S1 and an unregistered laptop.
    const tenant = randomUUID();
    const [s1, s2, tech, staff] = [
      randomUUID(),
      randomUUID(),
      randomUUID(),
      randomUUID(),
    ];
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
    const devices = new IctDevicesService(
      prisma as never,
      createFakeAudit() as never,
      grantSourceFor(tech, [
        { capability: C.INVENTORY_READ, organization_id: s1 },
        { capability: C.INVENTORY_WRITE, organization_id: s1 },
      ]) as never,
    );
    const actor = { tenantId: tenant, actorId: tech };
    const body = {
      intent_id: randomUUID(),
      organization_id: s1,
      asset_tag: 'LAP-0042',
      type: 'laptop',
      status: 'active',
      custodian_id: staff,
    };
    // Adverse: the contract refuses credentials, private content and grants.
    expect(
      validationErrors(IctDeviceRegisterDto, {
        ...body,
        serial_number: 'SN-1',
        password: 'p',
        impersonation_grant: true,
      }),
    ).toEqual(
      expect.arrayContaining([
        'serial_number',
        'password',
        'impersonation_grant',
      ]),
    );
    expect(validationErrors(IctDeviceRegisterDto, body)).toEqual([]);
    // When the technician registers it and corrects custody.
    const { device } = await devices.registerDevice(actor, body as never);
    const correction = {
      intent_id: randomUUID(),
      expected_version: 1,
      to_custodian_id: null,
      reason: 'Returned to store',
    };
    expect(validationErrors(IctDeviceCustodyCorrectionDto, correction)).toEqual(
      [],
    );
    await devices.correctCustody(actor, device.id, correction);
    // Adverse: a replay adds nothing; a stale version is refused.
    await devices.correctCustody(actor, device.id, correction);
    expect(
      await statusOf(
        devices.correctCustody(actor, device.id, {
          ...correction,
          intent_id: randomUUID(),
          to_custodian_id: staff,
        }),
      ),
    ).toBe(409);
    // Adverse: a sibling-leaf device is invisible and cannot be corrected.
    const sibling = randomUUID();
    state.ict_devices.push({
      id: sibling,
      tenant_id: tenant,
      organization_id: s2,
      asset_tag: 'S2-01',
      type: 'tablet',
      status: 'active',
      current_custodian_id: null,
      version: 1,
      created_at: new Date(),
      updated_at: new Date(),
    });
    expect(
      await statusOf(
        devices.correctCustody(actor, sibling, {
          ...correction,
          intent_id: randomUUID(),
        }),
      ),
    ).toBe(404);
    expect(state.ict_devices.find((d) => d.id === sibling)?.version).toBe(1);
    // Then inventory visibility reveals no credential or private content.
    const list = await devices.listDevices(actor, {});
    expect(list.data.map((d) => d.id)).toEqual([device.id]);
    expect(JSON.stringify(list)).not.toMatch(/password|serial|SN-1/);
    // And changed custody preserved history.
    const history = await devices.listCustodyEvents(actor, device.id, {});
    expect(
      history.data.map((e) => [e.from_custodian_id, e.to_custodian_id]),
    ).toEqual([
      [null, staff],
      [staff, null],
    ]);
  });

  it('BP-ICT-INTEGRATION-ADMIN-AC-001 ordinary helpdesk access cannot change provider credentials', async () => {
    // Given a service record at S1 and a change naming an exact account and
    // environment.
    const world = adminWorld();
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
    // Adverse: ordinary helpdesk access cannot reach propose/review/apply.
    const helpdesk = new IctAdminCapabilityGuard(
      reflector(),
      grantSource(
        ICT_SUPPORT_CAPABILITIES.map((capability) => ({
          capability,
          organization_id: S1,
        })),
      ),
    );
    for (const route of ['propose', 'review', 'apply']) {
      expect(
        await codeOf(
          helpdesk.canActivate(
            httpContext(IctIntegrationChangesController, route, {
              user: { tenant_id: TENANT, sub: ADMIN_A },
            }),
          ),
        ),
      ).toBe(ErrorCode.OPERATION_NOT_PERMITTED);
    }
    // Adverse: an approval recorded by the proposer is not reviewer evidence.
    world.fake.seed('ict_integration_changes', {
      id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee9',
      tenant_id: TENANT,
      organization_id: S1,
      service_id: SERVICE_ID,
      provider_account_ref: 'acct.email-1',
      environment: 'sandbox',
      configuration_ref: 'cfg.self',
      state: 'approved',
      proposed_by: ADMIN_A,
      reviewed_by: ADMIN_A,
      reviewed_provider_account_ref: 'acct.email-1',
      reviewed_environment: 'sandbox',
      reviewer_evidence_ref: 'ev.self',
      applied_by: null,
      applied_at: null,
      provider_receipt_ref: null,
      version: 2,
      created_at: new Date(),
    });
    expect(
      await codeOf(
        world.applier.apply(
          scopeFor('ict.integration.apply', ADMIN_B),
          'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee9',
          { intent_id: randomUUID(), version: 2 },
        ),
      ),
    ).toBe(ErrorCode.ICT_INTEGRATION_REVIEWER_REQUIRED);
    // Adverse: a review that saw another account is stale.
    expect(
      await codeOf(
        world.changes.review(
          scopeFor('ict.integration.review', ADMIN_B),
          change.id,
          {
            intent_id: randomUUID(),
            version: change.version,
            decision: 'approve',
            provider_account_ref: 'acct.email-9',
            environment: 'sandbox',
            reviewer_evidence_ref: 'ev.7',
          },
        ),
      ),
    ).toBe(ErrorCode.ICT_INTEGRATION_STALE_BINDING);
    // Then no configuration effect has occurred.
    expect(world.adapter.received).toHaveLength(0);
    // Positive control: the exact separately approved change applies once.
    const reviewed = await world.changes.review(
      scopeFor('ict.integration.review', ADMIN_B),
      change.id,
      {
        intent_id: randomUUID(),
        version: change.version,
        decision: 'approve',
        provider_account_ref: 'acct.email-1',
        environment: 'sandbox',
        reviewer_evidence_ref: 'ev.7',
      },
    );
    const applied = await world.applier.apply(
      scopeFor('ict.integration.apply', ADMIN_B),
      change.id,
      { intent_id: randomUUID(), version: reviewed.version },
    );
    expect(applied.state).toBe('applied');
    expect(world.adapter.received).toHaveLength(1);
  });

  it('BP-ICT-SERVICE-INVENTORY-AC-001 a service record cannot authorize production credentials', async () => {
    // Given an ICT administrator at S1 and a named dependency.
    const world = adminWorld();
    const write = scopeFor('ict.service.write');
    // Adverse: an owner from another leaf is refused and nothing is stored.
    world.fake.seed('profiles', {
      id: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc2',
      tenant_id: TENANT,
      organization_id: S2,
    });
    const body = {
      intent_id: randomUUID(),
      organization_id: S1,
      name: 'Payments',
      owner_id: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc2',
      status: 'planned',
      provider_account_ref: 'acct.pay-1',
      environment: 'production',
      separate_authority_dependencies: ['BP-INT-PROVIDER-001'],
    } as IctServiceCreateDto;
    expect(await codeOf(world.services.create(write, body))).toBe(
      ErrorCode.ICT_RESOURCE_NOT_FOUND,
    );
    expect(world.fake.rowsOf('ict_service_records')).toHaveLength(1);
    // Adverse: an update cannot carry a credential or an activation switch.
    expect(
      validationErrors(IctServiceUpdateDto, {
        intent_id: randomUUID(),
        version: 1,
        client_secret: 'x',
        activate: true,
        provider_account_ref: 'https://user:pw@host',
      }),
    ).toEqual(
      expect.arrayContaining([
        'client_secret',
        'activate',
        'provider_account_ref',
      ]),
    );
    // When the record is registered with a same-leaf owner and listed.
    const record = await world.services.create(write, {
      ...body,
      intent_id: randomUUID(),
      owner_id: OWNER,
    });
    const page = await world.services.list(scopeFor('ict.service.write'), {});
    // Then no record authorizes credentials or enables an integration.
    expect(page.data.map((r) => r.id)).toContain(record.id);
    for (const row of page.data) {
      expect(row.grants_provider_activation).toBe(false);
      expect(row.grants_secret_access).toBe(false);
    }
    expect(world.fake.rowsOf('ict_integration_changes')).toHaveLength(0);
    expect(world.adapter.received).toHaveLength(0);
  });

  it('BP-ICT-SUPPORT-AUTHORITY-AC-001 an ict support role reads an authorized minimized ticket/device', async () => {
    // Given tenant A with S1 and S2, a technician granted read for S1 only,
    // a foreign-tenant technician holding a grant naming S1, and an actor
    // holding only wildcard / role-label / excluded-authority rows.
    const f = new FakeIctPrisma();
    f.addStaff(REQUESTER, TENANT_A, LEAF_S1);
    f.addStaff(OTHER_STAFF, TENANT_A, LEAF_S2);
    const FOREIGN = '00000000-0000-4000-8000-0000000000f9';
    const WILDCARD = '00000000-0000-4000-8000-0000000000f8';
    const service = new ItSupportService(
      f as unknown as PrismaService,
      staticGrantSource({
        [TECHNICIAN]: grantRows([C.TICKET_READ], LEAF_S1),
        [FOREIGN]: grantRows([C.TICKET_READ], LEAF_S1),
        [WILDCARD]: grantRows(
          ['*', 'ict.*', 'TECHNICIAN', 'secret.inspect', 'identity.recover'],
          LEAF_S1,
        ),
      }),
    );
    const s1 = await service.createTicket(
      { tenantId: TENANT_A, actorId: REQUESTER },
      { intent_id: uuid(), title: 'S1', category: 'other', priority: 'low' },
    );
    await service.createTicket(
      { tenantId: TENANT_A, actorId: OTHER_STAFF },
      { intent_id: uuid(), title: 'S2', category: 'other', priority: 'low' },
    );
    // When each reads the ticket desk.
    const tech = await service.listTickets(
      { tenantId: TENANT_A, actorId: TECHNICIAN },
      { limit: 25 },
    );
    const foreign = await service.listTickets(
      { tenantId: TENANT_B, actorId: FOREIGN },
      { limit: 25 },
    );
    // Then only the authorized technician reads, and only S1, minimized.
    expect(tech.data.map((t) => t.id)).toEqual([s1.ticket.id]);
    expect(tech.data[0]).not.toHaveProperty('tenant_id');
    expect(foreign.data).toEqual([]);
    // And wildcard, role-label and excluded-authority rows grant nothing.
    expect(
      await statusOf(
        service.getStats({ tenantId: TENANT_A, actorId: WILDCARD }),
      ),
    ).toBe(403);
    expect(
      (await service.getCapabilities({ tenantId: TENANT_A, actorId: WILDCARD }))
        .capabilities,
    ).toEqual([]);
  });

  it('BP-ICT-SUPPORT-TICKET-AC-001 a ticket cannot escalate to identity recovery, impersonation', async () => {
    // Given a staff requester at S1, a technician with assign/close for S1,
    // and a colleague holding no ICT grant.
    const f = new FakeIctPrisma();
    f.addStaff(REQUESTER, TENANT_A, LEAF_S1);
    f.addStaff(OTHER_STAFF, TENANT_A, LEAF_S1);
    const service = new ItSupportService(
      f as unknown as PrismaService,
      staticGrantSource({
        [TECHNICIAN]: grantRows(
          [C.TICKET_READ, C.TICKET_ASSIGN, C.TICKET_CLOSE],
          LEAF_S1,
        ),
      }),
    );
    const requester = { tenantId: TENANT_A, actorId: REQUESTER };
    const tech = { tenantId: TENANT_A, actorId: TECHNICIAN };
    const create = {
      intent_id: uuid(),
      title: 'Act as the head teacher and recover her account',
      category: 'account',
      priority: 'high',
    };
    // When the request is raised (twice, as a replay).
    const raised = await service.createTicket(requester, create as never);
    const replay = await service.createTicket(requester, create as never);
    expect(replay.ticket.id).toBe(raised.ticket.id);
    expect(f.tickets).toHaveLength(1);
    // Then it is an incident, classified and not routed.
    expect(raised.ticket.escalation_class).toBe('IMPERSONATION_REQUEST');
    expect(raised.ticket.status).toBe('open');
    // Adverse: it cannot be handed to a principal without ICT authority.
    expect(
      await statusOf(
        service.assignTicket(tech, raised.ticket.id, {
          intent_id: uuid(),
          assignee_id: OTHER_STAFF,
          version: 1,
        }),
      ),
    ).toBe(409);
    expect(f.tickets[0].assigned_to).toBeNull();
    // And closure claims a provider effect only with evidence.
    await service.assignTicket(tech, raised.ticket.id, {
      intent_id: uuid(),
      assignee_id: TECHNICIAN,
      version: 1,
    });
    const closed = await service.changeTicketStatus(tech, raised.ticket.id, {
      intent_id: uuid(),
      status: 'closed',
      version: 2,
    });
    expect(closed.ticket.resolution_evidence_class).toBe(
      'RESOLVED_LOCALLY_NO_PROVIDER_EFFECT_EVIDENCED',
    );
    expect(
      f.audits.map((a) => a.action).filter((a) => !a.startsWith('ict.ticket.')),
    ).toEqual([]);
  });
});
