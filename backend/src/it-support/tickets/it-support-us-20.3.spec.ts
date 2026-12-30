/**
 * US-20.3 (BP-ICT-SUPPORT-TICKET-AC-001): a staff requester at S1 raises a
 * ticket, a technician with the ICT capability for S1 assigns and closes it.
 * The requester sees only their own tickets, unsafe diagnostics are excluded,
 * the ticket cannot escalate, and closure claims no provider effect.
 */
import { ICT_CAPABILITY as C } from '../../common/capabilities/ict-support.capabilities';
import type { PrismaService } from '../../prisma/prisma.service';
import { ItSupportService } from '../it-support.service';
import {
  FakeIctPrisma,
  LEAF_S1,
  OTHER_STAFF,
  REQUESTER,
  TECHNICIAN,
  TENANT_A,
  grantRows,
  staticGrantSource,
  uuid,
} from './ict-ticket-test.fixture';

const actor = (actorId: string) => ({ tenantId: TENANT_A, actorId });

describe('US-20.3 raise, assign and close a scoped ticket', () => {
  it('runs the full journey with minimum diagnostics and truthful closure', async () => {
    const f = new FakeIctPrisma();
    f.addStaff(REQUESTER, TENANT_A, LEAF_S1);
    f.addStaff(OTHER_STAFF, TENANT_A, LEAF_S1);
    const techGrants = grantRows(
      [C.TICKET_READ, C.TICKET_ASSIGN, C.TICKET_CLOSE],
      LEAF_S1,
    );
    const service = new ItSupportService(
      f as unknown as PrismaService,
      staticGrantSource({ [TECHNICIAN]: techGrants }),
    );

    const raised = await service.createTicket(actor(REQUESTER), {
      intent_id: uuid(),
      title: 'Cannot sign in, please reset my password',
      description: 'My old password: Spring#2025 stopped working',
      category: 'account',
      priority: 'normal',
    });
    expect(raised.ticket.escalation_class).toBe('IDENTITY_RECOVERY_REQUEST');
    expect(raised.ticket.description).not.toContain('Spring#2025');
    expect(raised.notices[0].code).toBe('ICT.CONTENT.REDACTED');
    await service.createTicket(actor(OTHER_STAFF), {
      intent_id: uuid(),
      title: 'Other staff ticket',
      category: 'other',
      priority: 'low',
    });

    const own = await service.listTickets(actor(REQUESTER), { limit: 25 });
    expect(own.data.map((t) => t.id)).toEqual([raised.ticket.id]);
    await expect(
      service.getTicket(actor(OTHER_STAFF), raised.ticket.id),
    ).rejects.toMatchObject({ status: 404 });

    const assigned = await service.assignTicket(
      actor(TECHNICIAN),
      raised.ticket.id,
      { intent_id: uuid(), assignee_id: TECHNICIAN, version: 1 },
    );
    expect(assigned.ticket).toMatchObject({
      assigned_to: TECHNICIAN,
      version: 2,
    });

    const closed = await service.changeTicketStatus(
      actor(TECHNICIAN),
      raised.ticket.id,
      {
        intent_id: uuid(),
        status: 'resolved',
        version: 2,
        resolution_note: 'Advised user to use the school recovery desk',
      },
    );
    expect(closed.ticket).toMatchObject({
      status: 'resolved',
      resolution_evidence_class:
        'RESOLVED_LOCALLY_NO_PROVIDER_EFFECT_EVIDENCED',
    });
    expect(f.audits.map((a) => a.action)).toEqual([
      'ict.ticket.created',
      'ict.ticket.redacted',
      'ict.ticket.created',
      'ict.ticket.assigned',
      'ict.ticket.closed',
    ]);
  });

  it('a non-staff principal cannot raise a ticket', async () => {
    const f = new FakeIctPrisma();
    const service = new ItSupportService(
      f as unknown as PrismaService,
      staticGrantSource({}),
    );
    await expect(
      service.createTicket(actor(REQUESTER), {
        intent_id: uuid(),
        title: 'x',
        category: 'other',
        priority: 'low',
      }),
    ).rejects.toMatchObject({ status: 403 });
    expect(f.tickets).toHaveLength(0);
  });
});
