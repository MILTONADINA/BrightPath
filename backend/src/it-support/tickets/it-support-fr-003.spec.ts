/**
 * FR-003 (BP-GLOBAL-AC-004): ZERO_OR_ONE per mutation, bound to catalogue
 * operation, intent, actor/scope and semantic digest. Same intent + digest
 * replays the first outcome; same intent + different digest is a 409.
 */
import {
  ICT_CAPABILITY as C,
  ICT_OPERATION,
} from '../../common/capabilities/ict-support.capabilities';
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

const body = (intent: string) => ({
  intent_id: intent,
  title: 'Laptop broken',
  category: 'hardware' as const,
  priority: 'normal' as const,
});

describe('feature 20 BP-GLOBAL-AC-004 FR-003 durable idempotency', () => {
  it('every ticket mutation declares ZERO_OR_ONE and reads declare NONE', () => {
    expect(ICT_OPERATION.TICKET_CREATE.idempotency).toBe('ZERO_OR_ONE');
    expect(ICT_OPERATION.TICKET_ASSIGN.idempotency).toBe('ZERO_OR_ONE');
    expect(ICT_OPERATION.TICKET_STATUS.idempotency).toBe('ZERO_OR_ONE');
    expect(ICT_OPERATION.TICKET_LIST.idempotency).toBe('NONE');
  });

  it('a retried create with the same intent returns the first ticket and writes once', async () => {
    const f = new FakeIctPrisma();
    const prisma = f as unknown as PrismaService;
    const ctx = ctxFor(REQUESTER, LEAF_S1);
    const intent = uuid();
    const first = await createIctTicket(prisma, ctx, body(intent));
    const again = await createIctTicket(prisma, ctx, body(intent));
    expect(again.replayed).toBe(true);
    expect(again.ticket.id).toBe(first.ticket.id);
    expect(f.tickets).toHaveLength(1);
    expect(
      f.audits.filter((a) => a.action === 'ict.ticket.created'),
    ).toHaveLength(1);
  });

  it('the same intent with a different request is refused with 409 and no effect', async () => {
    const f = new FakeIctPrisma();
    const prisma = f as unknown as PrismaService;
    const ctx = ctxFor(REQUESTER, LEAF_S1);
    const intent = uuid();
    await createIctTicket(prisma, ctx, body(intent));
    const err = await createIctTicket(prisma, ctx, {
      ...body(intent),
      title: 'Different',
    }).catch((e) => e);
    expect(err.getStatus()).toBe(409);
    expect(err.getResponse()).toMatchObject({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    });
    expect(f.tickets).toHaveLength(1);
  });

  it('a different actor reusing the intent is refused', async () => {
    const f = new FakeIctPrisma();
    const prisma = f as unknown as PrismaService;
    const intent = uuid();
    await createIctTicket(prisma, ctxFor(REQUESTER, LEAF_S1), body(intent));
    await expect(
      createIctTicket(prisma, ctxFor(TECHNICIAN, LEAF_S1), body(intent)),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('a retried status change replays instead of bumping the version twice', async () => {
    const f = new FakeIctPrisma();
    const prisma = f as unknown as PrismaService;
    const t = await createIctTicket(
      prisma,
      ctxFor(REQUESTER, LEAF_S1),
      body(uuid()),
    );
    const tech = ctxFor(
      TECHNICIAN,
      null,
      grantRows([C.TICKET_CLOSE, C.TICKET_ASSIGN], LEAF_S1),
    );
    const dto = {
      intent_id: uuid(),
      status: 'in_progress' as const,
      version: 1,
    };
    const a = await changeIctTicketStatus(prisma, tech, t.ticket.id, dto);
    const b = await changeIctTicketStatus(prisma, tech, t.ticket.id, dto);
    expect(a.ticket.version).toBe(2);
    expect(b).toMatchObject({ replayed: true, ticket: { version: 2 } });
    const assign = { intent_id: uuid(), assignee_id: TECHNICIAN, version: 2 };
    const grants = grantRows([C.TICKET_READ], LEAF_S1);
    await assignIctTicket(prisma, tech, grants, t.ticket.id, assign);
    await expect(
      assignIctTicket(prisma, tech, grants, t.ticket.id, assign),
    ).resolves.toMatchObject({ replayed: true });
    expect(f.intents).toHaveLength(3);
  });

  it('a lost unique race resolves to the winner, not a second effect', async () => {
    const f = new FakeIctPrisma();
    const prisma = f as unknown as PrismaService;
    const ctx = ctxFor(REQUESTER, LEAF_S1);
    const intent = uuid();
    const [x, y] = await Promise.all([
      createIctTicket(prisma, ctx, body(intent)),
      createIctTicket(prisma, ctx, body(intent)),
    ]);
    expect(x.ticket.id).toBe(y.ticket.id);
    expect(f.tickets).toHaveLength(1);
  });
});
