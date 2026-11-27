import { Prisma } from '@prisma/client';
import { ProcessingRestrictionService } from './processing-restriction.service';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrivacyActor } from './privacy-rights-scope.helper';

const T = 'tenant-1';
const SCHOOL = 'school-1';
const actor: PrivacyActor = {
  tenantId: T,
  userId: 'user-1',
  scope: { tenantWide: false, organizationIds: [SCHOOL] },
};
const wide: PrivacyActor = {
  ...actor,
  scope: { tenantWide: true, organizationIds: [] },
};

function setup() {
  const tx = {
    rights_cases: { findFirst: jest.fn() },
    processing_restrictions: {
      create: jest.fn(),
      findFirst: jest.fn(),
      updateMany: jest.fn(),
      findFirstOrThrow: jest.fn(),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma = {
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
    processing_restrictions: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
    },
  };
  return { tx, prisma, svc: new ProcessingRestrictionService(prisma as never) };
}

const dto = (over: object = {}) =>
  ({
    subject_ref: 'subj',
    purpose: 'marketing',
    data_classes: ['a', 'a', 'b'],
    intent_id: 'intent-1',
    ...over,
  }) as never;

describe('ProcessingRestrictionService.apply', () => {
  it('creates a scoped restriction with de-duplicated classes, mapped exceptions and an audit row', async () => {
    const { tx, svc } = setup();
    tx.processing_restrictions.create.mockResolvedValue({ id: 'r1' });
    const out = await svc.apply(
      actor,
      dto({
        effective_from: '2026-01-02T00:00:00.000Z',
        exceptions: [
          { kind: 'LEGAL_HOLD', ref: 'ref', operation: 'op', extra: 'x' },
        ],
      }),
    );
    expect(out).toEqual({ id: 'r1' });
    const data = tx.processing_restrictions.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: T,
      organization_id: SCHOOL,
      case_id: null,
      data_classes: ['a', 'b'],
      exceptions: [{ kind: 'LEGAL_HOLD', ref: 'ref', operation: 'op' }],
      intent_id: 'intent-1',
      created_by: 'user-1',
    });
    expect(data.effective_from).toEqual(new Date('2026-01-02T00:00:00.000Z'));
    expect(tx.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: T,
      action: 'privacy.restriction.applied',
      resource_id: 'r1',
      changes: { purpose: 'marketing', exceptions: 1 },
    });
  });

  it('checks the linked case inside tenant and school scope; an unowned case is not found', async () => {
    const { tx, svc } = setup();
    tx.rights_cases.findFirst.mockResolvedValue(null);
    await expect(
      svc.apply(actor, dto({ case_id: 'case-9' })),
    ).rejects.toMatchObject({
      response: expect.anything(),
    });
    expect(tx.rights_cases.findFirst.mock.calls[0][0].where).toEqual({
      id: 'case-9',
      tenant_id: T,
      organization_id: { in: [SCHOOL] },
    });
    expect(tx.processing_restrictions.create).not.toHaveBeenCalled();
  });

  it('links an owned case, tenant-wide filing without organization yields null', async () => {
    const { tx, svc } = setup();
    tx.rights_cases.findFirst.mockResolvedValue({ id: 'case-1' });
    tx.processing_restrictions.create.mockResolvedValue({ id: 'r2' });
    await svc.apply(wide, dto({ case_id: 'case-1' }));
    expect(tx.rights_cases.findFirst.mock.calls[0][0].where).toEqual({
      id: 'case-1',
      tenant_id: T,
    });
    expect(
      tx.processing_restrictions.create.mock.calls[0][0].data,
    ).toMatchObject({
      case_id: 'case-1',
      organization_id: null,
    });
  });

  const unique = () =>
    new Prisma.PrismaClientKnownRequestError('dup', {
      code: 'P2002',
      clientVersion: 'x',
    });

  it('replays the prior row on a unique violation with the same intent', async () => {
    const { tx, prisma, svc } = setup();
    tx.processing_restrictions.create.mockRejectedValue(unique());
    prisma.processing_restrictions.findFirst.mockResolvedValue({
      id: 'old',
      subject_ref: 'subj',
      purpose: 'marketing',
    });
    await expect(svc.apply(actor, dto())).resolves.toMatchObject({ id: 'old' });
    expect(
      prisma.processing_restrictions.findFirst.mock.calls[0][0].where,
    ).toEqual({
      tenant_id: T,
      intent_id: 'intent-1',
    });
  });

  it('rejects a replay whose subject or purpose differ, or that has no prior row', async () => {
    const { tx, prisma, svc } = setup();
    tx.processing_restrictions.create.mockRejectedValue(unique());
    prisma.processing_restrictions.findFirst.mockResolvedValueOnce({
      id: 'o',
      subject_ref: 'other',
      purpose: 'marketing',
    });
    await expect(svc.apply(actor, dto())).rejects.toBeDefined();
    prisma.processing_restrictions.findFirst.mockResolvedValueOnce({
      id: 'o',
      subject_ref: 'subj',
      purpose: 'other',
    });
    await expect(svc.apply(actor, dto())).rejects.toBeDefined();
    prisma.processing_restrictions.findFirst.mockResolvedValueOnce(null);
    await expect(svc.apply(actor, dto())).rejects.toBeDefined();
  });

  it('rethrows non-unique errors', async () => {
    const { tx, svc } = setup();
    tx.processing_restrictions.create.mockRejectedValue(new Error('boom'));
    await expect(svc.apply(actor, dto())).rejects.toThrow('boom');
  });
});

describe('ProcessingRestrictionService.lift', () => {
  const lift = { expected_version: 2, reason: 'done' } as never;

  it('lifts with optimistic version and returns the refreshed view', async () => {
    const { tx, svc } = setup();
    tx.processing_restrictions.findFirst.mockResolvedValue({
      id: 'r1',
      version: 2,
      lifted_at: null,
    });
    tx.processing_restrictions.updateMany.mockResolvedValue({ count: 1 });
    tx.processing_restrictions.findFirstOrThrow.mockResolvedValue({
      id: 'r1',
      version: 3,
    });
    await expect(svc.lift(actor, 'r1', lift)).resolves.toEqual({
      id: 'r1',
      version: 3,
    });
    expect(tx.processing_restrictions.findFirst.mock.calls[0][0].where).toEqual(
      {
        id: 'r1',
        tenant_id: T,
        organization_id: { in: [SCHOOL] },
      },
    );
    expect(
      tx.processing_restrictions.updateMany.mock.calls[0][0],
    ).toMatchObject({
      where: { id: 'r1', tenant_id: T, version: 2, lifted_at: null },
      data: {
        lifted_by: 'user-1',
        lift_reason: 'done',
        version: { increment: 1 },
      },
    });
    expect(tx.audit_logs.create.mock.calls[0][0].data.action).toBe(
      'privacy.restriction.lifted',
    );
  });

  it('is not found when out of scope', async () => {
    const { tx, svc } = setup();
    tx.processing_restrictions.findFirst.mockResolvedValue(null);
    await expect(svc.lift(actor, 'r1', lift)).rejects.toBeDefined();
    expect(tx.processing_restrictions.updateMany).not.toHaveBeenCalled();
  });

  it('refuses a stale expected version', async () => {
    const { tx, svc } = setup();
    tx.processing_restrictions.findFirst.mockResolvedValue({
      id: 'r1',
      version: 5,
      lifted_at: null,
    });
    await expect(svc.lift(actor, 'r1', lift)).rejects.toBeDefined();
    expect(tx.processing_restrictions.updateMany).not.toHaveBeenCalled();
  });

  it('refuses an already lifted restriction with the dedicated code', async () => {
    const { tx, svc } = setup();
    tx.processing_restrictions.findFirst.mockResolvedValue({
      id: 'r1',
      version: 2,
      lifted_at: new Date(),
    });
    await expect(svc.lift(actor, 'r1', lift)).rejects.toMatchObject({
      code: ErrorCode.RIGHTS_RESTRICTION_ALREADY_LIFTED,
    });
  });

  it('treats a lost update race (count != 1) as a stale version', async () => {
    const { tx, svc } = setup();
    tx.processing_restrictions.findFirst.mockResolvedValue({
      id: 'r1',
      version: 2,
      lifted_at: null,
    });
    tx.processing_restrictions.updateMany.mockResolvedValue({ count: 0 });
    await expect(svc.lift(actor, 'r1', lift)).rejects.toBeDefined();
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });
});

describe('ProcessingRestrictionService.list', () => {
  it('applies scope, filters, cursor and paginates with hasMore', async () => {
    const { prisma, svc } = setup();
    prisma.processing_restrictions.findMany.mockResolvedValue([
      { id: 'a' },
      { id: 'b' },
      { id: 'c' },
    ]);
    prisma.processing_restrictions.count.mockResolvedValue(7);
    const page = await svc.list(actor, {
      limit: 2,
      cursor: 'cur',
      subject_ref: 's',
      active_only: true,
    } as never);
    expect(page.data.map((r) => r.id)).toEqual(['a', 'b']);
    expect(page.meta).toEqual({
      total: 7,
      limit: 2,
      hasMore: true,
      nextCursor: 'b',
    });
    const call = prisma.processing_restrictions.findMany.mock.calls[0][0];
    expect(call.where).toEqual({
      tenant_id: T,
      organization_id: { in: [SCHOOL] },
      subject_ref: 's',
      lifted_at: null,
    });
    expect(call).toMatchObject({ take: 3, cursor: { id: 'cur' }, skip: 1 });
  });

  it('defaults to 25 without filters or cursor', async () => {
    const { prisma, svc } = setup();
    prisma.processing_restrictions.findMany.mockResolvedValue([]);
    prisma.processing_restrictions.count.mockResolvedValue(0);
    const page = await svc.list(wide, {} as never);
    expect(page.meta).toMatchObject({
      limit: 25,
      hasMore: false,
      nextCursor: null,
    });
    const call = prisma.processing_restrictions.findMany.mock.calls[0][0];
    expect(call.where).toEqual({ tenant_id: T });
    expect(call.cursor).toBeUndefined();
  });
});
