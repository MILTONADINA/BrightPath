import { ErrorCode } from '../../common/errors/error-codes';
import { ICT_CAPABILITY as C } from '../../common/capabilities/ict-support.capabilities';
import type { PrismaService } from '../../prisma/prisma.service';
import { createIctTicket } from './ict-ticket-create.helper';
import { assignIctTicket } from './ict-ticket-update.helper';
import {
  FakeIctPrisma,
  LEAF_S1,
  REQUESTER,
  TECHNICIAN,
  ctxFor,
  grantRows,
  uuid,
} from './ict-ticket-test.fixture';

const tech = () =>
  ctxFor(TECHNICIAN, null, grantRows([C.TICKET_ASSIGN], LEAF_S1));
const assignees = () => grantRows([C.TICKET_READ], LEAF_S1);

async function seeded() {
  const f = new FakeIctPrisma();
  const prisma = f as unknown as PrismaService;
  const t = await createIctTicket(prisma, ctxFor(REQUESTER, LEAF_S1), {
    intent_id: uuid(),
    title: 'Projector',
    category: 'hardware',
    priority: 'low',
  });
  return { f, prisma, id: t.ticket.id };
}
const codeOf = async (p: Promise<unknown>) => {
  try {
    await p;
  } catch (e) {
    return (
      (e as { code?: string; response?: { code?: string } }).code ??
      (e as { response?: { code?: string } }).response?.code
    );
  }
  throw new Error('expected refusal');
};
const dtoFor = (version: number, intent = uuid()) => ({
  intent_id: intent,
  assignee_id: TECHNICIAN,
  version,
});

describe('ticket mutation guard rails', () => {
  it('a caller without the capability grant cannot see the ticket at all', async () => {
    const { prisma, id } = await seeded();
    const nobody = ctxFor(TECHNICIAN, null, []);
    expect(
      await codeOf(assignIctTicket(prisma, nobody, assignees(), id, dtoFor(1))),
    ).toBe(ErrorCode.ICT_RESOURCE_NOT_FOUND);
  });

  it('an unknown ticket answers not-found', async () => {
    const { prisma } = await seeded();
    expect(
      await codeOf(
        assignIctTicket(prisma, tech(), assignees(), uuid(), dtoFor(1)),
      ),
    ).toBe(ErrorCode.ICT_RESOURCE_NOT_FOUND);
  });

  it('a ticket that vanishes inside the transaction answers not-found and writes nothing', async () => {
    const { f, prisma, id } = await seeded();
    const real = f.ict_support_tickets.findFirst;
    let n = 0;
    f.ict_support_tickets.findFirst = async (args) =>
      ++n === 1 ? real(args) : null;
    expect(
      await codeOf(assignIctTicket(prisma, tech(), assignees(), id, dtoFor(1))),
    ).toBe(ErrorCode.ICT_RESOURCE_NOT_FOUND);
    expect(f.intents).toHaveLength(1);
  });

  it('a lost compare-and-set on version is a version conflict with no intent recorded', async () => {
    const { f, prisma, id } = await seeded();
    f.ict_support_tickets.updateMany = async () => ({ count: 0 });
    expect(
      await codeOf(assignIctTicket(prisma, tech(), assignees(), id, dtoFor(1))),
    ).toBe(ErrorCode.ICT_VERSION_CONFLICT);
    expect(f.intents).toHaveLength(1);
  });

  it('a ticket unreadable after the write rolls the whole mutation back', async () => {
    const { f, prisma, id } = await seeded();
    const real = f.ict_support_tickets.findFirst;
    let n = 0;
    f.ict_support_tickets.findFirst = async (args) =>
      ++n <= 2 ? real(args) : null;
    expect(
      await codeOf(assignIctTicket(prisma, tech(), assignees(), id, dtoFor(1))),
    ).toBe(ErrorCode.ICT_RESOURCE_NOT_FOUND);
    expect(f.tickets[0].assigned_to).toBeNull();
  });
});

describe('ticket mutation replay and races', () => {
  it('a replayed intent whose ticket is no longer readable answers not-found', async () => {
    const { f, prisma, id } = await seeded();
    const dto = dtoFor(1);
    await assignIctTicket(prisma, tech(), assignees(), id, dto);
    const real = f.ict_support_tickets.findFirst;
    let n = 0;
    f.ict_support_tickets.findFirst = async (args) =>
      ++n === 1 ? real(args) : null;
    expect(
      await codeOf(assignIctTicket(prisma, tech(), assignees(), id, dto)),
    ).toBe(ErrorCode.ICT_RESOURCE_NOT_FOUND);
  });

  it('a unique-key race whose twin committed answers the replayed ticket', async () => {
    const { f, prisma, id } = await seeded();
    const dto = dtoFor(1);
    const first = await assignIctTicket(prisma, tech(), assignees(), id, dto);
    expect(first.replayed).toBe(false);
    f.$transaction = (async () => {
      throw Object.assign(new Error('unique'), { code: 'P2002' });
    }) as never;
    const again = await assignIctTicket(prisma, tech(), assignees(), id, dto);
    expect(again.replayed).toBe(true);
    expect(again.ticket.id).toBe(id);
  });

  it('a unique-key error with no committed twin is rethrown', async () => {
    const { f, prisma, id } = await seeded();
    const boom = Object.assign(new Error('unique'), { code: 'P2002' });
    f.$transaction = (async () => {
      throw boom;
    }) as never;
    await expect(
      assignIctTicket(prisma, tech(), assignees(), id, dtoFor(1)),
    ).rejects.toBe(boom);
  });
});
