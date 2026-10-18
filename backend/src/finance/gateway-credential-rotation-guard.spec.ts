import { ConflictException } from '@nestjs/common';
import { assertProviderCredentialRotationSafe } from './gateway-credential-rotation-guard';

describe('assertProviderCredentialRotationSafe', () => {
  const base = {
    tenantId: 'tenant-1',
    gateway: 'stripe',
    settingsPatch: { secret_key: 'next' },
  };

  it('allows rotation when no provider object is in flight', async () => {
    const prisma = { payments: { count: jest.fn().mockResolvedValue(0) } };
    await expect(
      assertProviderCredentialRotationSafe({
        ...base,
        prisma: prisma as never,
      }),
    ).resolves.toBeUndefined();
  });

  it('blocks rotation while a non-terminal provider payment has a reference', async () => {
    const prisma = { payments: { count: jest.fn().mockResolvedValue(1) } };
    await expect(
      assertProviderCredentialRotationSafe({
        ...base,
        prisma: prisma as never,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.payments.count).toHaveBeenCalledWith({
      where: expect.objectContaining({
        tenant_id: 'tenant-1',
        payment_reference: { not: null },
        status: { notIn: expect.arrayContaining(['completed', 'failed']) },
      }),
    });
  });

  it('does not query for an omission-only settings patch', async () => {
    const count = jest.fn();
    await expect(
      assertProviderCredentialRotationSafe({
        ...base,
        settingsPatch: {},
        prisma: { payments: { count } } as never,
      }),
    ).resolves.toBeUndefined();
    expect(count).not.toHaveBeenCalled();
  });

  it('scopes in-flight objects to the gateway being rotated', async () => {
    const count = jest.fn().mockResolvedValue(0);
    await assertProviderCredentialRotationSafe({
      ...base,
      prisma: { payments: { count } } as never,
    });
    expect(count).toHaveBeenCalledWith({
      where: expect.objectContaining({
        payment_method: { in: ['stripe', 'card', 'online'] },
      }),
    });
  });

  it('blocks rotation when a subscription payment still owns a provider reference', async () => {
    const subscriptionCount = jest.fn().mockResolvedValue(1);
    await expect(
      assertProviderCredentialRotationSafe({
        ...base,
        prisma: {
          payments: { count: jest.fn().mockResolvedValue(0) },
          subscription_payments: { count: subscriptionCount },
        } as never,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(subscriptionCount).toHaveBeenCalledWith({
      where: expect.objectContaining({
        tenant_id: 'tenant-1',
        payment_method: { in: ['stripe', 'card', 'online'] },
        payment_reference: { not: null },
        status: { notIn: expect.arrayContaining(['completed', 'failed']) },
      }),
    });
  });
});
