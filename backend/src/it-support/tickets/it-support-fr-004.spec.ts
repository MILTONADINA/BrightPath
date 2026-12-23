/**
 * FR-004 (BP-AUDIT-WRITE-001): the audit fact commits atomically with the
 * effect and carries opaque identifiers only.
 */
import { ICT_CAPABILITY as C } from '../../common/capabilities/ict-support.capabilities';
import type { PrismaService } from '../../prisma/prisma.service';
import { createIctTicket } from './ict-ticket-create.helper';
import {
  assignIctTicket,
  changeIctTicketStatus,
} from './ict-ticket-update.helper';
import {
  FakeIctPrisma,
  LEAF_S1,
  REQUESTER,
  TECHNICIAN,
  ctxFor,
  grantRows,
  uuid,
} from './ict-ticket-test.fixture';

const SECRET = 'password: Hunter2Secret!';

describe('feature 20 BP-AUDIT-WRITE-001 FR-004 atomic, minimized audit facts', () => {
  it('writes created, assigned and closed facts with opaque ids and no text', async () => {
    const f = new FakeIctPrisma();
    const prisma = f as unknown as PrismaService;
    const t = await createIctTicket(prisma, ctxFor(REQUESTER, LEAF_S1), {
      intent_id: uuid(),
      title: 'Email login fails',
      description: `My ${SECRET}`,
      category: 'email',
      priority: 'high',
    });
    const tech = ctxFor(
      TECHNICIAN,
      null,
      grantRows([C.TICKET_ASSIGN, C.TICKET_CLOSE], LEAF_S1),
    );
    await assignIctTicket(
      prisma,
      tech,
      grantRows([C.TICKET_READ], LEAF_S1),
      t.ticket.id,
      { intent_id: uuid(), assignee_id: TECHNICIAN, version: 1 },
    );
    await changeIctTicketStatus(prisma, tech, t.ticket.id, {
      intent_id: uuid(),
      status: 'resolved',
      version: 2,
      resolution_note: 'Reset mailbox rule',
    });
    expect(f.audits.map((a) => a.action)).toEqual([
      'ict.ticket.created',
      'ict.ticket.redacted',
      'ict.ticket.assigned',
      'ict.ticket.closed',
    ]);
    for (const audit of f.audits) {
      expect(audit).toMatchObject({
        tenant_id: expect.any(String),
        school_id: LEAF_S1,
        resource_type: 'ict_support_ticket',
        resource_id: t.ticket.id,
      });
      const serialized = JSON.stringify(audit.changes);
      expect(serialized).not.toContain('Hunter2');
      expect(serialized).not.toContain('Email login');
      expect(serialized).not.toContain('mailbox');
    }
  });

  it('a failed audit write rolls the effect back', async () => {
    const f = new FakeIctPrisma();
    f.audit_logs.create = async () => {
      throw new Error('audit down');
    };
    await expect(
      createIctTicket(
        f as unknown as PrismaService,
        ctxFor(REQUESTER, LEAF_S1),
        {
          intent_id: uuid(),
          title: 'Projector',
          category: 'hardware',
          priority: 'low',
        },
      ),
    ).rejects.toThrow('audit down');
    expect(f.tickets).toHaveLength(0);
    expect(f.intents).toHaveLength(0);
  });
});
