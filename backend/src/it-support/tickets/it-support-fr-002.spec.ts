/**
 * FR-002 (BP-GLOBAL-AC-002): closed vocabularies, bounded lengths,
 * whitelist/forbidNonWhitelisted, keyset pagination max 100 with declared
 * completeness.
 */
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { PrismaService } from '../../prisma/prisma.service';
import { IctSupportAssignTicketDto } from '../dto/assign-ticket.dto';
import { IctSupportCreateTicketDto } from '../dto/create-ticket.dto';
import { IctSupportTicketListQueryDto } from '../dto/it-ticket-query.dto';
import { IctSupportUpdateTicketStatusDto } from '../dto/update-ticket-status.dto';
import { listScopedTickets } from '../it-support-ticket-scope.helper';
import { createIctTicket } from './ict-ticket-create.helper';
import {
  FakeIctPrisma,
  LEAF_S1,
  REQUESTER,
  ctxFor,
  uuid,
} from './ict-ticket-test.fixture';

async function errors<T extends object>(
  cls: new () => T,
  payload: Record<string, unknown>,
) {
  const errs = await validate(plainToInstance(cls, payload) as object, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return errs.map((e) => e.property);
}
const base = {
  intent_id: uuid(),
  title: 'Wi-Fi down',
  category: 'network',
  priority: 'high',
};

describe('feature 20 BP-GLOBAL-AC-002 FR-002 validated DTOs and bounded lists', () => {
  it('accepts a valid create body', async () => {
    expect(await errors(IctSupportCreateTicketDto, base)).toEqual([]);
  });

  it.each([
    ['title empty', { title: '' }, 'title'],
    ['title 121', { title: 'x'.repeat(121) }, 'title'],
    ['description 4001', { description: 'x'.repeat(4001) }, 'description'],
    ['unknown category', { category: 'printing' }, 'category'],
    ['unknown priority', { priority: 'urgent' }, 'priority'],
    ['missing intent', { intent_id: undefined }, 'intent_id'],
  ])('rejects %s', async (_l, patch, prop) => {
    expect(
      await errors(IctSupportCreateTicketDto, { ...base, ...patch }),
    ).toContain(prop);
  });

  it('rejects client-supplied scope, requester or status fields', async () => {
    for (const extra of [
      'tenant_id',
      'organization_id',
      'requested_by',
      'status',
    ]) {
      expect(
        await errors(IctSupportCreateTicketDto, { ...base, [extra]: 'x' }),
      ).toContain(extra);
    }
  });

  it('rejects on_hold and requires a version on status change', async () => {
    const ok = { intent_id: uuid(), status: 'resolved', version: 1 };
    expect(await errors(IctSupportUpdateTicketStatusDto, ok)).toEqual([]);
    expect(
      await errors(IctSupportUpdateTicketStatusDto, {
        ...ok,
        status: 'on_hold',
      }),
    ).toContain('status');
    expect(
      await errors(IctSupportUpdateTicketStatusDto, {
        ...ok,
        version: undefined,
      }),
    ).toContain('version');
    expect(
      await errors(IctSupportUpdateTicketStatusDto, {
        ...ok,
        resolution_note: 'x'.repeat(2001),
      }),
    ).toContain('resolution_note');
    expect(
      await errors(IctSupportUpdateTicketStatusDto, {
        ...ok,
        evidence_ref: 'https://x/y?token=1',
      }),
    ).toContain('evidence_ref');
  });

  it('assignment needs a uuid assignee and a version', async () => {
    expect(
      await errors(IctSupportAssignTicketDto, {
        intent_id: uuid(),
        assignee_id: 'bob',
        version: 1,
      }),
    ).toContain('assignee_id');
  });

  it('list limit is 1..100', async () => {
    expect(
      await errors(IctSupportTicketListQueryDto, { limit: 101 }),
    ).toContain('limit');
    expect(await errors(IctSupportTicketListQueryDto, { limit: 0 })).toContain(
      'limit',
    );
    expect(await errors(IctSupportTicketListQueryDto, { page: 2 })).toContain(
      'page',
    );
  });

  it('pages by cursor and declares completeness', async () => {
    const f = new FakeIctPrisma();
    const prisma = f as unknown as PrismaService;
    const ctx = ctxFor(REQUESTER, LEAF_S1);
    for (let i = 0; i < 3; i++) {
      await createIctTicket(prisma, ctx, {
        ...base,
        intent_id: uuid(),
      } as IctSupportCreateTicketDto);
    }
    const first = await listScopedTickets(prisma, ctx, { limit: 2 });
    expect(first.data).toHaveLength(2);
    expect(first.meta).toMatchObject({
      total: 3,
      hasMore: true,
      complete: false,
    });
    const second = await listScopedTickets(prisma, ctx, {
      limit: 2,
      after: first.meta.nextCursor ?? undefined,
    });
    expect(second.data).toHaveLength(1);
    expect(second.meta.complete).toBe(true);
  });
});
