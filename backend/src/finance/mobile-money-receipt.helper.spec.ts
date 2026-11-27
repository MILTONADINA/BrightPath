import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  MobileMoneyReceiptRequirementError,
  mobileMoneyReceiptId,
  persistCanonicalMobileMoneyReceipt,
  persistCleanupMobileMoneyReceipt,
} from './mobile-money-receipt.helper';

describe('mobile-money cleanup receipt', () => {
  const payment = {
    id: '50000000-0000-4000-8000-000000000005',
    tenant_id: '10000000-0000-4000-8000-000000000001',
    student_id: '30000000-0000-4000-8000-000000000003',
    guardian_id: null,
    processed_by: '40000000-0000-4000-8000-000000000004',
    payment_method: 'mtn',
    amount: new Prisma.Decimal('1842.75'),
    currency: 'ugx',
  };

  it('queues the exact payer/currency receipt under the Edge-compatible id', async () => {
    const create = jest.fn().mockResolvedValue({ id: 'created' });
    const tx = {
      notifications: { create },
      profiles: {
        findFirst: jest.fn().mockResolvedValue({ id: payment.processed_by }),
      },
      students: { findFirst: jest.fn() },
      guardians: { findFirst: jest.fn() },
      student_guardians: { findFirst: jest.fn() },
    } as any;

    await persistCleanupMobileMoneyReceipt(tx, new Logger(), payment);

    expect(create).toHaveBeenCalledWith({
      data: {
        id: mobileMoneyReceiptId('mtn', payment.id),
        tenant_id: payment.tenant_id,
        recipient_id: payment.processed_by,
        subject: 'Payment Received',
        body: 'MTN Mobile Money payment of UGX 1842.75 received successfully.',
        type: 'payment',
        channel: 'in_app',
        status: 'pending',
        metadata: {
          payment_id: payment.id,
          provider: 'mtn',
          currency: 'UGX',
        },
      },
      select: { id: true },
    });
    expect(tx.profiles.findFirst).toHaveBeenCalledWith({
      where: {
        id: payment.processed_by,
        tenant_id: payment.tenant_id,
      },
      select: { id: true },
    });
    expect(tx.guardians.findFirst).not.toHaveBeenCalled();
    expect(tx.students.findFirst).not.toHaveBeenCalled();
  });

  it('uses the tenant-scoped student profile before any guardian fallback', async () => {
    const create = jest.fn().mockResolvedValue({ id: 'created' });
    const tx = {
      notifications: { create },
      profiles: { findFirst: jest.fn() },
      students: {
        findFirst: jest.fn().mockResolvedValue({ profile_id: 'student-user' }),
      },
      guardians: { findFirst: jest.fn() },
      student_guardians: { findFirst: jest.fn() },
    } as any;

    await persistCanonicalMobileMoneyReceipt(tx, new Logger(), {
      ...payment,
      processed_by: null,
    });

    expect(tx.students.findFirst).toHaveBeenCalledWith({
      where: { id: payment.student_id, tenant_id: payment.tenant_id },
      select: { profile_id: true },
    });
    expect(create.mock.calls[0][0].data.recipient_id).toBe('student-user');
    expect(tx.guardians.findFirst).not.toHaveBeenCalled();
    expect(tx.student_guardians.findFirst).not.toHaveBeenCalled();
  });

  it('fails the canonical transaction when no exact receipt recipient exists', async () => {
    const tx = {
      notifications: { create: jest.fn() },
      profiles: { findFirst: jest.fn() },
      students: { findFirst: jest.fn().mockResolvedValue(null) },
      guardians: { findFirst: jest.fn() },
      student_guardians: { findFirst: jest.fn().mockResolvedValue(null) },
    } as any;

    await expect(
      persistCanonicalMobileMoneyReceipt(tx, new Logger(), {
        ...payment,
        processed_by: null,
        guardian_id: null,
      }),
    ).rejects.toBeInstanceOf(MobileMoneyReceiptRequirementError);
    expect(tx.notifications.create).not.toHaveBeenCalled();
  });

  it('fails the canonical transaction when exact currency is absent', async () => {
    const tx = {
      notifications: { create: jest.fn() },
      profiles: { findFirst: jest.fn() },
      students: { findFirst: jest.fn() },
      guardians: { findFirst: jest.fn() },
      student_guardians: { findFirst: jest.fn() },
    } as any;

    await expect(
      persistCanonicalMobileMoneyReceipt(tx, new Logger(), {
        ...payment,
        currency: null,
      }),
    ).rejects.toMatchObject({ requirement: 'amount_or_currency' });
  });

  it('propagates notification persistence failure to the settlement transaction', async () => {
    const tx = {
      notifications: {
        create: jest.fn().mockRejectedValue(new Error('tagged DB outage')),
      },
      profiles: {
        findFirst: jest.fn().mockResolvedValue({ id: payment.processed_by }),
      },
      students: { findFirst: jest.fn() },
      guardians: { findFirst: jest.fn() },
      student_guardians: { findFirst: jest.fn() },
    } as any;

    await expect(
      persistCleanupMobileMoneyReceipt(tx, new Logger(), payment),
    ).rejects.toThrow('tagged DB outage');
  });
});
