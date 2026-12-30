import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { EmploymentExitCustodyService } from './employment-exit-custody.service';

const TENANT = 'tenant-1';
const ORG = 'org-1';
const SCOPE = { tenantWide: true, organizationIds: [] } as never;
const PAST = new Date('2026-06-30T00:00:00.000Z');

function p2002() {
  return new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'test',
  });
}

function build() {
  const tx: any = {
    staff: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: 'staff-1', organization_id: ORG }),
    },
    employment_transitions: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: 'exit-1', effective_date: PAST }),
    },
    employment_exit_work_items: {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([{ id: 'item-1' }]),
      create: jest.fn().mockResolvedValue({ id: 'item-1' }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma: any = {
    ...tx,
    $transaction: jest.fn((cb: (t: unknown) => unknown) => cb(tx)),
  };
  return { service: new EmploymentExitCustodyService(prisma), tx, prisma };
}

const openDto = {
  intent_id: 'idem-test-1',
  item_kind: 'asset_return',
} as never;

describe('EmploymentExitCustodyService coverage', () => {
  it('open refuses an exit that does not exist', async () => {
    const { service, tx } = build();
    tx.employment_transitions.findFirst.mockResolvedValue(null);
    await expect(
      service.open('staff-1', 'exit-1', TENANT, SCOPE, openDto, 'actor-1'),
    ).rejects.toThrow('Employment exit not found');
    expect(tx.employment_exit_work_items.create).not.toHaveBeenCalled();
  });

  it('open replays the stored item for the same intent, staff, exit and kind', async () => {
    const { service, tx } = build();
    const stored = {
      id: 'item-9',
      staff_id: 'staff-1',
      exit_transition_id: 'exit-1',
      item_kind: 'asset_return',
    };
    tx.employment_exit_work_items.findFirst.mockResolvedValue(stored);
    await expect(
      service.open('staff-1', 'exit-1', TENANT, SCOPE, openDto, 'actor-1'),
    ).resolves.toBe(stored);
    expect(tx.employment_exit_work_items.create).not.toHaveBeenCalled();
  });

  it('open refuses an intent reused for a different custody item', async () => {
    const { service, tx } = build();
    tx.employment_exit_work_items.findFirst.mockResolvedValue({
      id: 'item-9',
      staff_id: 'staff-1',
      exit_transition_id: 'exit-1',
      item_kind: 'key_return',
    });
    await expect(
      service.open('staff-1', 'exit-1', TENANT, SCOPE, openDto, 'actor-1'),
    ).rejects.toThrow(
      'This intent id was already used for a different custody item',
    );
  });

  it('open stores a null evidence_ref when none is supplied', async () => {
    const { service, tx } = build();
    await service.open('staff-1', 'exit-1', TENANT, SCOPE, openDto, 'actor-1');
    expect(
      tx.employment_exit_work_items.create.mock.calls[0][0].data.evidence_ref,
    ).toBeNull();
  });

  it('maps a unique-constraint race on open to a conflict', async () => {
    const { service, tx } = build();
    tx.employment_exit_work_items.create.mockRejectedValue(p2002());
    await expect(
      service.open('staff-1', 'exit-1', TENANT, SCOPE, openDto, 'actor-1'),
    ).rejects.toThrow('This exit custody intent was already recorded');
  });

  it('rethrows an unrelated error from open unchanged', async () => {
    const { service, tx } = build();
    const boom = new Error('boom');
    tx.employment_exit_work_items.create.mockRejectedValue(boom);
    await expect(
      service.open('staff-1', 'exit-1', TENANT, SCOPE, openDto, 'actor-1'),
    ).rejects.toBe(boom);
  });

  describe('complete', () => {
    const item = {
      id: 'item-1',
      staff_id: 'staff-1',
      organization_id: ORG,
      item_kind: 'asset_return',
      status: 'open',
    };

    it('refuses an unknown item and an item outside the actor scope', async () => {
      const { service, tx } = build();
      await expect(
        service.complete('item-1', TENANT, SCOPE, 'actor-1'),
      ).rejects.toThrow('Exit work item not found');
      tx.employment_exit_work_items.findFirst.mockResolvedValue(item);
      tx.staff.findFirst.mockResolvedValue(null);
      await expect(
        service.complete('item-1', TENANT, SCOPE, 'actor-1'),
      ).rejects.toThrow('Exit work item not found');
    });

    it('returns an already completed item without writing', async () => {
      const { service, tx } = build();
      tx.employment_exit_work_items.findFirst.mockResolvedValue({
        ...item,
        status: 'done',
      });
      const out: any = await service.complete(
        'item-1',
        TENANT,
        SCOPE,
        'actor-1',
      );
      expect(out.status).toBe('done');
      expect(tx.employment_exit_work_items.updateMany).not.toHaveBeenCalled();
      expect(tx.audit_logs.create).not.toHaveBeenCalled();
    });

    it('completes an open item once and audits it', async () => {
      const { service, tx } = build();
      tx.employment_exit_work_items.findFirst.mockResolvedValue(item);
      const out: any = await service.complete(
        'item-1',
        TENANT,
        SCOPE,
        'actor-1',
      );
      expect(out).toMatchObject({ status: 'done', completed_by: 'actor-1' });
      expect(tx.audit_logs.create.mock.calls[0][0].data.action).toBe(
        'employment_exit_item.completed',
      );
    });

    it('refuses with a conflict when another request completed it first', async () => {
      const { service, tx } = build();
      tx.employment_exit_work_items.findFirst.mockResolvedValue(item);
      tx.employment_exit_work_items.updateMany.mockResolvedValue({ count: 0 });
      await expect(
        service.complete('item-1', TENANT, SCOPE, 'actor-1'),
      ).rejects.toThrow(ConflictException);
      expect(tx.audit_logs.create).not.toHaveBeenCalled();
    });
  });

  describe('list', () => {
    it('refuses an out-of-scope staff member and an unknown exit', async () => {
      const { service, tx } = build();
      tx.staff.findFirst.mockResolvedValueOnce(null);
      await expect(
        service.list('staff-1', 'exit-1', TENANT, SCOPE, {} as never),
      ).rejects.toThrow('Staff member not found');
      tx.employment_transitions.findFirst.mockResolvedValue(null);
      await expect(
        service.list('staff-1', 'exit-1', TENANT, SCOPE, {} as never),
      ).rejects.toThrow('Employment exit not found');
    });

    it('applies the default page size and honours explicit paging', async () => {
      const { service, tx } = build();
      await expect(
        service.list('staff-1', 'exit-1', TENANT, SCOPE, {} as never),
      ).resolves.toEqual({
        items: [{ id: 'item-1' }],
      });
      expect(
        tx.employment_exit_work_items.findMany.mock.calls[0][0],
      ).toMatchObject({ skip: 0, take: 50 });
      await service.list('staff-1', 'exit-1', TENANT, SCOPE, {
        offset: 10,
        limit: 5,
      } as never);
      expect(
        tx.employment_exit_work_items.findMany.mock.calls[1][0],
      ).toMatchObject({ skip: 10, take: 5 });
    });
  });
});
