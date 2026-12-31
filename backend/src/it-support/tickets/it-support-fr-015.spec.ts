/**
 * FR-015 (BP-ICT-SUPPORT-TICKET-AC-001): create, assign and close a scoped
 * ticket with actual support authority; a ticket cannot escalate to identity
 * recovery, impersonation or production access; closure never claims a
 * provider effect without evidence; concurrent changes are ordered by CAS.
 */
import { ICT_CAPABILITY as C } from '../../common/capabilities/ict-support.capabilities';
import type { PrismaService } from '../../prisma/prisma.service';
import { classifyIctTicketEscalation } from './ict-ticket-escalation.helper';
import { createIctTicket } from './ict-ticket-create.helper';
import {
  assignIctTicket,
  changeIctTicketStatus,
  closureEvidenceClass,
} from './ict-ticket-update.helper';
import {
  FakeIctPrisma,
  LEAF_S1,
  LEAF_S2,
  OTHER_STAFF,
  REQUESTER,
  TECHNICIAN,
  ctxFor,
  grantRows,
  uuid,
} from './ict-ticket-test.fixture';

const tech = ctxFor(
  TECHNICIAN,
  null,
  grantRows([C.TICKET_ASSIGN, C.TICKET_CLOSE, C.TICKET_READ], LEAF_S1),
);
async function seed(f: FakeIctPrisma, title = 'Laptop will not boot') {
  return createIctTicket(
    f as unknown as PrismaService,
    ctxFor(REQUESTER, LEAF_S1),
    { intent_id: uuid(), title, category: 'hardware', priority: 'high' },
  );
}

describe('feature 20 BP-ICT-SUPPORT-TICKET-001 FR-015 scoped ticket lifecycle', () => {
  it.each([
    ['Please reset my password', 'IDENTITY_RECOVERY_REQUEST'],
    ['Can you log in as the bursar and fix it', 'IMPERSONATION_REQUEST'],
    ['Deploy to production tonight', 'PRODUCTION_ACCESS_REQUEST'],
    ['Send me the api key for SMS', 'SECRET_REQUEST'],
    ['Printer jams on tray 2', 'NONE'],
  ])('classifies "%s" as %s (incident record only)', (title, cls) => {
    expect(classifyIctTicketEscalation({ title, description: null })).toBe(cls);
  });

  it('an escalation-shaped ticket is stored as an ordinary open incident with no routing', async () => {
    const f = new FakeIctPrisma();
    const out = await seed(
      f,
      'Reset my password and log in as the head teacher',
    );
    expect(out.ticket).toMatchObject({
      status: 'open',
      assigned_to: null,
      escalation_class: 'IMPERSONATION_REQUEST',
    });
    expect(f.audits.map((a) => a.action)).toEqual(['ict.ticket.created']);
  });

  it('closure without evidence records "resolved locally, no provider effect evidenced"', async () => {
    const f = new FakeIctPrisma();
    const t = await seed(f);
    const out = await changeIctTicketStatus(
      f as unknown as PrismaService,
      tech,
      t.ticket.id,
      { intent_id: uuid(), status: 'resolved', version: 1 },
    );
    expect(out.ticket).toMatchObject({
      resolution_evidence_class:
        'RESOLVED_LOCALLY_NO_PROVIDER_EFFECT_EVIDENCED',
      resolution_outcome: 'resolved locally, no provider effect evidenced',
    });
    expect(closureEvidenceClass('closed', 'case-42')).toBe(
      'EVIDENCE_REFERENCED',
    );
    expect(closureEvidenceClass('in_progress', 'case-42')).toBeNull();
  });

  it('concurrent assign and close: one wins, the loser gets ICT.VERSION.CONFLICT', async () => {
    const f = new FakeIctPrisma();
    const prisma = f as unknown as PrismaService;
    const t = await seed(f);
    const [a, b] = await Promise.allSettled([
      assignIctTicket(
        prisma,
        tech,
        grantRows([C.TICKET_READ], LEAF_S1),
        t.ticket.id,
        { intent_id: uuid(), assignee_id: TECHNICIAN, version: 1 },
      ),
      changeIctTicketStatus(prisma, tech, t.ticket.id, {
        intent_id: uuid(),
        status: 'closed',
        version: 1,
      }),
    ]);
    const outcomes = [a, b].map((r) => r.status);
    expect(outcomes.sort()).toEqual(['fulfilled', 'rejected']);
    const loser = [a, b].find(
      (r) => r.status === 'rejected',
    ) as PromiseRejectedResult;
    expect(loser.reason.getStatus()).toBe(409);
    expect(loser.reason.getResponse()).toMatchObject({
      code: 'ICT.VERSION.CONFLICT',
    });
    expect(f.tickets[0].version).toBe(2);
  });

  it('the assignee must hold an ICT grant for the ticket leaf', async () => {
    const f = new FakeIctPrisma();
    const t = await seed(f);
    const err = await assignIctTicket(
      f as unknown as PrismaService,
      tech,
      grantRows([C.TICKET_READ], LEAF_S2),
      t.ticket.id,
      {
        intent_id: uuid(),
        assignee_id: OTHER_STAFF,
        version: 1,
      },
    ).catch((e) => e);
    expect(err.getResponse()).toMatchObject({
      code: 'ICT.ASSIGNMENT.CONFLICT',
    });
    expect(f.tickets[0].assigned_to).toBeNull();
  });

  it('a closed ticket cannot be assigned', async () => {
    const f = new FakeIctPrisma();
    const prisma = f as unknown as PrismaService;
    const t = await seed(f);
    await changeIctTicketStatus(prisma, tech, t.ticket.id, {
      intent_id: uuid(),
      status: 'closed',
      version: 1,
    });
    await expect(
      assignIctTicket(
        prisma,
        tech,
        grantRows([C.TICKET_READ], LEAF_S1),
        t.ticket.id,
        { intent_id: uuid(), assignee_id: TECHNICIAN, version: 2 },
      ),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('the requester cannot assign or close their own ticket without the ICT grant', async () => {
    const f = new FakeIctPrisma();
    const prisma = f as unknown as PrismaService;
    const t = await seed(f);
    const requester = ctxFor(REQUESTER, LEAF_S1);
    await expect(
      changeIctTicketStatus(prisma, requester, t.ticket.id, {
        intent_id: uuid(),
        status: 'closed',
        version: 1,
      }),
    ).rejects.toMatchObject({ status: 404 });
    await expect(
      assignIctTicket(prisma, requester, [], t.ticket.id, {
        intent_id: uuid(),
        assignee_id: REQUESTER,
        version: 1,
      }),
    ).rejects.toMatchObject({ status: 404 });
  });
});
