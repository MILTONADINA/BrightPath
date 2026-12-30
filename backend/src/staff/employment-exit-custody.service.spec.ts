import {
  BadRequestException,
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { EmploymentExitCustodyService } from './employment-exit-custody.service';
import {
  custodyItemEffect,
  EXIT_CUSTODY_ITEM_KINDS,
  isExitEffective,
} from './employment-exit-custody.rules';
import { CreateExitCustodyItemDto } from './dto/employment-exit-custody.dto';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const STAFF = '33333333-3333-4333-8333-333333333333';
const EXIT = '55555555-5555-4555-8555-555555555555';
const ITEM = '66666666-6666-4666-8666-666666666666';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const INTENT = '77777777-7777-4777-8777-777777777777';
const SCOPE: ActorOrganizationScope = { tenantWide: true, organizationIds: [] };
const PAST = new Date('2026-06-30T00:00:00.000Z');
const FUTURE = new Date('2099-01-01T00:00:00.000Z');

function dto(over: Record<string, unknown> = {}) {
  return Object.assign(new CreateExitCustodyItemDto(), {
    intent_id: INTENT,
    item_kind: 'asset_return',
    evidence_ref: 'asset-ref-1',
    ...over,
  });
}

function build(
  opts: { exitDate?: Date; replay?: unknown; itemStatus?: string } = {},
) {
  const tx = {
    staff: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: STAFF, organization_id: ORG }),
      updateMany: jest.fn(),
      update: jest.fn(),
    },
    employment_transitions: {
      findFirst: jest.fn().mockResolvedValue({
        id: EXIT,
        effective_date: opts.exitDate ?? PAST,
      }),
    },
    employment_exit_work_items: {
      findFirst: jest.fn().mockResolvedValue(opts.replay ?? null),
      create: jest
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({ id: ITEM, status: 'open', ...data }),
        ),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma: any = {
    $transaction: jest.fn((cb: (t: unknown) => unknown) => cb(tx)),
  };
  return { service: new EmploymentExitCustodyService(prisma), tx };
}

describe('US-16.6 exit custody, wage rights and effective-date boundary', () => {
  it('refuses a custody item before the exit is effective', async () => {
    const { service, tx } = build({ exitDate: FUTURE });
    await expect(
      service.open(STAFF, EXIT, TENANT, SCOPE, dto(), ACTOR),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(tx.employment_exit_work_items.create).not.toHaveBeenCalled();
  });

  it('opens each kind as its own resumable item on the effective exit', async () => {
    expect(Array.from(EXIT_CUSTODY_ITEM_KINDS).length).toBeGreaterThan(0);
    for (const kind of EXIT_CUSTODY_ITEM_KINDS) {
      const { service, tx } = build();
      await service.open(
        STAFF,
        EXIT,
        TENANT,
        SCOPE,
        dto({ item_kind: kind }),
        ACTOR,
      );
      const data = tx.employment_exit_work_items.create.mock.calls[0][0].data;
      expect(data).toMatchObject({
        exit_transition_id: EXIT,
        item_kind: kind,
        opened_by: ACTOR,
      });
    }
  });

  it('keeps disputed debt and missing asset records-only: no wage hold or payroll write', async () => {
    for (const kind of ['disputed_debt', 'missing_asset'] as const) {
      const { service, tx } = build();
      await service.open(
        STAFF,
        EXIT,
        TENANT,
        SCOPE,
        dto({ item_kind: kind }),
        ACTOR,
      );
      // Only the work item and its audit row are written; staff salary/HR columns are not.
      expect(tx.staff.updateMany).not.toHaveBeenCalled();
      expect(tx.staff.update).not.toHaveBeenCalled();
      expect(tx.employment_exit_work_items.create).toHaveBeenCalledTimes(1);
      expect(tx.audit_logs.create).toHaveBeenCalledTimes(1);
    }
    for (const kind of EXIT_CUSTODY_ITEM_KINDS) {
      expect(custodyItemEffect(kind)).toEqual({
        recordOnly: true,
        wageHold: false,
        payrollWrite: false,
      });
    }
  });

  it('treats a replayed intent as the same item and refuses reuse for another kind', async () => {
    const existing = {
      id: ITEM,
      staff_id: STAFF,
      exit_transition_id: EXIT,
      item_kind: 'asset_return',
    };
    const replay = build({ replay: existing });
    await expect(
      replay.service.open(STAFF, EXIT, TENANT, SCOPE, dto(), ACTOR),
    ).resolves.toBe(existing);
    expect(replay.tx.employment_exit_work_items.create).not.toHaveBeenCalled();

    const reuse = build({ replay: existing });
    await expect(
      reuse.service.open(
        STAFF,
        EXIT,
        TENANT,
        SCOPE,
        dto({ item_kind: 'handover' }),
        ACTOR,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('completes an item once; a repeat completion returns the stored state without a write', async () => {
    const { service, tx } = build();
    tx.employment_exit_work_items.findFirst.mockResolvedValueOnce({
      id: ITEM,
      tenant_id: TENANT,
      staff_id: STAFF,
      organization_id: ORG,
      item_kind: 'handover',
      status: 'open',
    });
    await service.complete(ITEM, TENANT, SCOPE, ACTOR);
    expect(
      tx.employment_exit_work_items.updateMany.mock.calls[0][0].where,
    ).toMatchObject({
      id: ITEM,
      status: 'open',
    });

    tx.employment_exit_work_items.findFirst.mockResolvedValueOnce({
      id: ITEM,
      staff_id: STAFF,
      organization_id: ORG,
      item_kind: 'handover',
      status: 'done',
    });
    await service.complete(ITEM, TENANT, SCOPE, ACTOR);
    expect(tx.employment_exit_work_items.updateMany).toHaveBeenCalledTimes(1);
  });

  it('hides items outside the actor school scope as not found', async () => {
    const { service, tx } = build();
    tx.employment_exit_work_items.findFirst.mockResolvedValueOnce({
      id: ITEM,
      staff_id: STAFF,
      organization_id: ORG,
      item_kind: 'handover',
      status: 'open',
    });
    tx.staff.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.complete(ITEM, TENANT, SCOPE, ACTOR),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.employment_exit_work_items.updateMany).not.toHaveBeenCalled();
  });

  it('treats the effective date as reached on the day it takes effect', () => {
    expect(isExitEffective(PAST, PAST)).toBe(true);
    expect(isExitEffective(FUTURE, PAST)).toBe(false);
  });
});

describe('feature 16 exit custody and wage rights rows (US-16.6)', () => {
  it('feature 16 BP-EMPLOYMENT-WAGE-RIGHTS-001 FR-019: a disputed debt or missing asset opens only a record-only work item, with no wage hold, staff column or payroll write, and the request cannot carry an amount or deduction, so no recovery happens outside a separate approved process', async () => {
    for (const kind of ['disputed_debt', 'missing_asset'] as const) {
      const { service, tx } = build();
      await service.open(
        STAFF,
        EXIT,
        TENANT,
        SCOPE,
        dto({ item_kind: kind }),
        ACTOR,
      );
      // tx has no payroll model: any payroll write would throw here.
      expect(tx.staff.updateMany).not.toHaveBeenCalled();
      expect(tx.staff.update).not.toHaveBeenCalled();
      expect(tx.employment_exit_work_items.create).toHaveBeenCalledTimes(1);
      expect(
        tx.employment_exit_work_items.create.mock.calls[0][0].data,
      ).not.toHaveProperty('amount');
      expect(custodyItemEffect(kind)).toEqual({
        recordOnly: true,
        wageHold: false,
        payrollWrite: false,
      });
    }
    const errors = await validate(
      plainToInstance(CreateExitCustodyItemDto, {
        ...dto({ item_kind: 'disputed_debt' }),
        amount: '5000.00',
        deduct_from_salary: true,
      }),
      { whitelist: true, forbidNonWhitelisted: true },
    );
    expect(errors.map((e) => e.property).sort()).toEqual([
      'amount',
      'deduct_from_salary',
    ]);
  });

  it('feature 16 BP-EMPLOYMENT-EXIT-CUSTODY-001 FR-008 NOT_PROVEN (asset, handover and retention items open separately on an effective exit and complete once, resumably, but nothing revokes access at the exit: the transition writes only HR date columns and the request authorization snapshot reads user_roles with no exit predicate, so the leaver keeps every grant)', async () => {
    for (const kind of ['asset_return', 'handover', 'retention'] as const) {
      const { service, tx } = build();
      await service.open(
        STAFF,
        EXIT,
        TENANT,
        SCOPE,
        dto({ item_kind: kind }),
        ACTOR,
      );
      expect(
        tx.employment_exit_work_items.create.mock.calls[0][0].data.item_kind,
      ).toBe(kind);
    }
  });
});
