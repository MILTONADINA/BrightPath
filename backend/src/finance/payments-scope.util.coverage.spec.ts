import { BadRequestException } from '@nestjs/common';
import {
  buildCreatedAtRange,
  buildPaymentDateRange,
  payerInvoiceRefusal,
  resolveAccessibleStudentIds,
} from './payments-scope.util';
import { tenantLocalDateInstantRange } from '../common/tenant-timezone.util';
import { parentPayerObligationView } from '../parents/parents-live-learners.helper';
import { identityRelationshipsEnabled } from '../identity/learner-relationship-live-set.helper';

jest.mock('../common/tenant-timezone.util');
jest.mock('../parents/parents-live-learners.helper', () => ({
  ...jest.requireActual('../parents/parents-live-learners.helper'),
  parentPayerObligationView: jest.fn(),
}));
jest.mock('../identity/learner-relationship-live-set.helper');

const tz = tenantLocalDateInstantRange as jest.Mock;

describe('buildCreatedAtRange', () => {
  const prisma = {} as never;
  beforeEach(() => jest.resetAllMocks());

  it('returns undefined when neither bound is given', async () => {
    await expect(buildCreatedAtRange(prisma, 't1')).resolves.toBeUndefined();
  });

  it('converts date-only bounds through the tenant timezone', async () => {
    const gte = new Date('2025-01-01T00:00:00Z');
    const lt = new Date('2025-02-01T00:00:00Z');
    tz.mockResolvedValueOnce({ gte }).mockResolvedValueOnce({ lt });
    await expect(
      buildCreatedAtRange(prisma, 't1', '2025-01-01', '2025-01-31'),
    ).resolves.toEqual({ gte, lt });
    expect(tz).toHaveBeenNthCalledWith(1, prisma, 't1', '2025-01-01');
    expect(tz).toHaveBeenNthCalledWith(
      2,
      prisma,
      't1',
      undefined,
      '2025-01-31',
    );
  });

  it('keeps qualified timestamps as exact instants (inclusive upper)', async () => {
    const out = await buildCreatedAtRange(
      prisma,
      't1',
      '2025-01-01T10:00:00Z',
      '2025-01-01T12:00:00Z',
    );
    expect(out).toEqual({
      gte: new Date('2025-01-01T10:00:00Z'),
      lte: new Date('2025-01-01T12:00:00Z'),
    });
    expect(tz).not.toHaveBeenCalled();
  });

  it('rejects an inverted timestamp range', async () => {
    await expect(
      buildCreatedAtRange(
        prisma,
        't1',
        '2025-01-02T00:00:00Z',
        '2025-01-01T00:00:00Z',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects when lower >= exclusive upper', async () => {
    const d = new Date('2025-01-01T00:00:00Z');
    tz.mockResolvedValueOnce({ gte: d }).mockResolvedValueOnce({ lt: d });
    await expect(
      buildCreatedAtRange(prisma, 't1', '2025-01-01', '2025-01-01'),
    ).rejects.toThrow('start_date must be on or before end_date');
  });
});

describe('payerInvoiceRefusal', () => {
  const view = parentPayerObligationView as jest.Mock;
  const flag = identityRelationshipsEnabled as jest.Mock;
  const prisma = { students: { findFirst: jest.fn() } };
  const call = (roles: string[]) =>
    payerInvoiceRefusal(prisma as never, 'u1', 't1', roles, 'inv1', {});
  beforeEach(() => {
    jest.resetAllMocks();
    flag.mockReturnValue(true);
    prisma.students.findFirst.mockResolvedValue(null);
  });

  it('returns null for staff callers without touching the db', async () => {
    await expect(call(['admin'])).resolves.toBeNull();
    await expect(call([])).resolves.toBeNull();
    expect(prisma.students.findFirst).not.toHaveBeenCalled();
  });

  it('returns null when the relationships flag is off', async () => {
    flag.mockReturnValue(false);
    await expect(call(['parent'])).resolves.toBeNull();
    expect(prisma.students.findFirst).not.toHaveBeenCalled();
  });

  it('returns null for a learner reading their own invoice, tenant scoped', async () => {
    prisma.students.findFirst.mockResolvedValue({ id: 's1' });
    await expect(call(['student'])).resolves.toBeNull();
    expect(prisma.students.findFirst).toHaveBeenCalledWith({
      where: {
        profile_id: 'u1',
        tenant_id: 't1',
        invoices: { some: { id: 'inv1', tenant_id: 't1' } },
      },
      select: { id: true },
    });
    expect(view).not.toHaveBeenCalled();
  });

  it('returns null when the obligation view is absent', async () => {
    view.mockResolvedValue(null);
    await expect(call(['parent'])).resolves.toBeNull();
    expect(view).toHaveBeenCalledWith(
      prisma,
      't1',
      'u1',
      undefined,
      { invoiceIds: ['inv1'] },
      {},
    );
  });

  it('returns the matching per-item refusal reason', async () => {
    view.mockResolvedValue({
      refusals: [
        { invoice_id: 'other', reason: 'x' },
        { invoice_id: 'inv1', reason: 'not_delegated' },
      ],
    });
    await expect(call(['parent'])).resolves.toBe('not_delegated');
  });

  it('returns null when the invoice has no refusal', async () => {
    view.mockResolvedValue({ refusals: [] });
    await expect(call(['parent'])).resolves.toBeNull();
  });
});

describe('buildPaymentDateRange', () => {
  it('returns undefined without bounds', () => {
    expect(buildPaymentDateRange()).toBeUndefined();
  });
  it('builds a half-open UTC range with end made exclusive', () => {
    expect(buildPaymentDateRange('2025-01-01', '2025-01-31')).toEqual({
      gte: new Date('2025-01-01T00:00:00Z'),
      lt: new Date('2025-02-01T00:00:00Z'),
    });
  });
  it('supports a single bound', () => {
    expect(buildPaymentDateRange('2025-01-01')).toEqual({
      gte: new Date('2025-01-01T00:00:00Z'),
    });
    expect(buildPaymentDateRange(undefined, '2025-01-31')).toEqual({
      lt: new Date('2025-02-01T00:00:00Z'),
    });
  });
  it('wraps malformed dates in a BadRequestException naming the field', () => {
    expect(() => buildPaymentDateRange('2025-02-31')).toThrow(
      BadRequestException,
    );
    expect(() => buildPaymentDateRange('2025-02-31')).toThrow(
      'start_date must be a valid',
    );
    expect(() => buildPaymentDateRange(undefined, 'nope')).toThrow(
      'end_date must be a valid',
    );
  });
  it('rejects start after end', () => {
    expect(() => buildPaymentDateRange('2025-03-02', '2025-03-01')).toThrow(
      'start_date must be on or before end_date',
    );
  });
});

describe('resolveAccessibleStudentIds', () => {
  const prisma = {
    students: { findMany: jest.fn() },
    guardians: { findMany: jest.fn() },
  };
  beforeEach(() => jest.resetAllMocks());

  it('returns null (no restriction) for staff and empty roles', async () => {
    await expect(
      resolveAccessibleStudentIds(prisma as never, 'u1', 't1', [
        'admin',
        'parent',
      ]),
    ).resolves.toBeNull();
    await expect(
      resolveAccessibleStudentIds(prisma as never, 'u1', 't1', []),
    ).resolves.toBeNull();
    expect(prisma.students.findMany).not.toHaveBeenCalled();
  });

  it('merges own student rows and guardian children, tenant scoped, deduplicated', async () => {
    prisma.students.findMany.mockResolvedValue([{ id: 's1' }]);
    prisma.guardians.findMany.mockResolvedValue([
      {
        student_guardians: [
          { student_id: 's2' },
          { student_id: null },
          { student_id: 's1' },
        ],
      },
      { student_guardians: [{ student_id: 's3' }] },
    ]);
    const out = await resolveAccessibleStudentIds(prisma as never, 'u1', 't1', [
      'parent',
      'student',
    ]);
    expect(out!.sort()).toEqual(['s1', 's2', 's3']);
    expect(prisma.students.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { profile_id: 'u1', tenant_id: 't1' } }),
    );
    expect(prisma.guardians.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { user_id: 'u1', tenant_id: 't1' } }),
    );
  });
});
