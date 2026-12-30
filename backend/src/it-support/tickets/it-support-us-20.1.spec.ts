/**
 * US-20.1 (BP-ICT-SUPPORT-AUTHORITY-AC-001): a technician holding the ICT
 * support capability for S1 only reads an authorized, minimized ticket set,
 * and cannot inspect secrets, impersonate, recover identity or activate
 * production through that role: no such route exists on the ICT surface and
 * every ICT operation outside the grant returns the same non-leaking denial.
 */
import { ICT_CAPABILITY as C } from '../../common/capabilities/ict-support.capabilities';
import type { PrismaService } from '../../prisma/prisma.service';
import { ItSupportController } from '../it-support.controller';
import { ItSupportService } from '../it-support.service';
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
} from './ict-ticket-test.fixture';

jest.mock('../../common/tenant-timezone.util', () => ({
  resolveTenantTimezone: jest.fn().mockResolvedValue('UTC'),
  tenantDayStartUtc: jest.fn().mockReturnValue(new Date(0)),
}));

const ALLOWED_RESPONSE_KEYS = [
  'assigned_to',
  'category',
  'created_at',
  'description',
  'escalation_class',
  'id',
  'organization_id',
  'priority',
  'requested_by',
  'resolution_evidence_class',
  'resolution_note',
  'resolution_outcome',
  'resolved_at',
  'status',
  'title',
  'updated_at',
  'version',
].sort();

function setup() {
  const f = new FakeIctPrisma();
  f.addStaff(REQUESTER, TENANT_A, LEAF_S1);
  f.addStaff(OTHER_STAFF, TENANT_A, LEAF_S2);
  const grants = staticGrantSource({
    [TECHNICIAN]: grantRows([C.TICKET_READ, C.INVENTORY_READ], LEAF_S1),
  });
  const service = new ItSupportService(f as unknown as PrismaService, grants);
  return { f, service };
}
const actor = (actorId: string) => ({ tenantId: TENANT_A, actorId });

describe('US-20.1 minimized ICT surface without secret authority', () => {
  it('lists only S1 tickets with an allowlisted projection', async () => {
    const { service } = setup();
    await service.createTicket(actor(REQUESTER), {
      intent_id: uuid(),
      title: 'S1 issue',
      category: 'software',
      priority: 'low',
    });
    await service.createTicket(actor(OTHER_STAFF), {
      intent_id: uuid(),
      title: 'S2 issue',
      category: 'software',
      priority: 'low',
    });
    const page = await service.listTickets(actor(TECHNICIAN), { limit: 25 });
    expect(page.data.map((t) => t.title)).toEqual(['S1 issue']);
    expect(Object.keys(page.data[0]).sort()).toEqual(ALLOWED_RESPONSE_KEYS);
    expect(page.data[0]).not.toHaveProperty('tenant_id');
    expect(page.data[0]).not.toHaveProperty('intent_id');
  });

  it('stats are counts only over the scoped set', async () => {
    const { f, service } = setup();
    f.$queryRaw = jest.fn().mockResolvedValue([{ count: 3n }]) as never;
    await service.createTicket(actor(REQUESTER), {
      intent_id: uuid(),
      title: 'S1',
      category: 'network',
      priority: 'critical',
    });
    await service.createTicket(actor(OTHER_STAFF), {
      intent_id: uuid(),
      title: 'S2',
      category: 'network',
      priority: 'critical',
    });
    await expect(service.getStats(actor(TECHNICIAN))).resolves.toEqual({
      openTickets: 1,
      resolvedToday: 0,
      criticalIssues: 1,
      activeDevices: 3,
    });
  });

  it('operations outside the grant get the same denial (assign/close/stats without grant)', async () => {
    const { service } = setup();
    const t = await service.createTicket(actor(REQUESTER), {
      intent_id: uuid(),
      title: 'S1',
      category: 'other',
      priority: 'low',
    });
    const close = await service
      .changeTicketStatus(actor(TECHNICIAN), t.ticket.id, {
        intent_id: uuid(),
        status: 'closed',
        version: 1,
      })
      .catch((e) => e);
    const unknown = await service
      .changeTicketStatus(actor(TECHNICIAN), uuid(), {
        intent_id: uuid(),
        status: 'closed',
        version: 1,
      })
      .catch((e) => e);
    expect(close.getResponse()).toEqual(unknown.getResponse());
    await expect(service.getStats(actor(REQUESTER))).rejects.toMatchObject({
      status: 403,
    });
  });

  it('the ICT controller exposes no secret, impersonation, recovery, provider or production route', () => {
    const names = Object.getOwnPropertyNames(ItSupportController.prototype)
      .join(' ')
      .toLowerCase();
    for (const forbidden of [
      'secret',
      'imperson',
      'recover',
      'password',
      'activate',
      'provider',
      'deploy',
      'release',
      'credential',
    ]) {
      expect(names).not.toContain(forbidden);
    }
  });
});
