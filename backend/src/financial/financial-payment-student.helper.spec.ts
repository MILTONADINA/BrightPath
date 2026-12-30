import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import {
  resolvePaymentStudentContext,
  resolvePaymentStudentId,
} from './financial-payment-student.helper';

describe('financial-payment-student.helper', () => {
  const findFirst = jest.fn();
  const prisma = { students: { findFirst } } as never;
  const scope = { tenantWide: false, organizationIds: ['o1'] } as never;
  beforeEach(() => jest.resetAllMocks());

  it('takes the student and school from the invoice and ignores a forged body student', async () => {
    const out = await resolvePaymentStudentContext(
      prisma,
      't1',
      { student_id: 's-invoice', organization_id: 'o1' },
      { student_id: 's-forged' },
      scope,
    );
    expect(out).toEqual({ studentId: 's-invoice', organizationId: 'o1' });
    expect(findFirst).not.toHaveBeenCalled();
  });

  it('falls back to the student relation school, then to a tenant-scoped student lookup', async () => {
    await expect(
      resolvePaymentStudentContext(
        prisma,
        't1',
        { student_id: 's1', students: { organization_id: 'o1' } },
        {},
        scope,
      ),
    ).resolves.toEqual({ studentId: 's1', organizationId: 'o1' });
    findFirst.mockResolvedValue({ id: 's1', organization_id: 'o1' });
    await expect(
      resolvePaymentStudentContext(
        prisma,
        't1',
        { student_id: 's1' },
        {},
        scope,
      ),
    ).resolves.toEqual({
      studentId: 's1',
      organizationId: 'o1',
    });
    expect(findFirst).toHaveBeenCalledWith({
      where: { id: 's1', tenant_id: 't1', deleted_at: null },
      select: { id: true, organization_id: true },
    });
  });

  it('keeps a null school only for legacy callers without a scope', async () => {
    findFirst.mockResolvedValue(null);
    await expect(
      resolvePaymentStudentContext(prisma, 't1', { student_id: 's1' }, {}),
    ).resolves.toEqual({
      studentId: 's1',
      organizationId: null,
    });
  });

  it('fails closed when a scoped caller cannot establish the invoice school', async () => {
    findFirst.mockResolvedValue({ id: 's1', organization_id: null });
    await expect(
      resolvePaymentStudentContext(
        prisma,
        't1',
        { student_id: 's1' },
        {},
        scope,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuses an invoice school outside the caller scope', async () => {
    await expect(
      resolvePaymentStudentContext(
        prisma,
        't1',
        { student_id: 's1', organization_id: 'o9' },
        {},
        scope,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('requires a student for a payment without an invoice', async () => {
    await expect(
      resolvePaymentStudentContext(prisma, 't1', null, {}),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('404s a standalone payment student outside the tenant', async () => {
    findFirst.mockResolvedValue(null);
    await expect(
      resolvePaymentStudentContext(prisma, 't1', null, { student_id: 's1' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('validates the standalone student school against the scope', async () => {
    findFirst.mockResolvedValue({ id: 's1', organization_id: 'o9' });
    await expect(
      resolvePaymentStudentContext(
        prisma,
        't1',
        null,
        { student_id: 's1' },
        scope,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    findFirst.mockResolvedValue({ id: 's1', organization_id: 'o1' });
    await expect(
      resolvePaymentStudentContext(
        prisma,
        't1',
        null,
        { student_id: 's1' },
        scope,
      ),
    ).resolves.toEqual({
      studentId: 's1',
      organizationId: 'o1',
    });
  });

  it('resolvePaymentStudentId returns only the student id', async () => {
    findFirst.mockResolvedValue({ id: 's1', organization_id: 'o1' });
    await expect(
      resolvePaymentStudentId(prisma, 't1', null, { student_id: 's1' }),
    ).resolves.toBe('s1');
  });
});
