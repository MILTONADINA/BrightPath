import {
  dispatchThroughAdapter,
  type SmsProviderAdapter,
} from './sms-provider-adapter';

/**
 * features/feature-09 FR-014 (BP-COMMS-PROVIDER-ACCEPT-001, BP-COMMS-READ-ACK-AC-001).
 * The sandbox adapter below stands in for a provider; it never leaves the process.
 * Acceptance evidence is written only by dispatchThroughAdapter.
 */

const TENANT = '11111111-1111-4111-8111-111111111111';
const PHONE = '+255****0001';

function prismaWith(createFails = false) {
  const create = createFails
    ? jest.fn().mockRejectedValue(new Error('write refused'))
    : jest.fn().mockResolvedValue({});
  return { prisma: { communication_provider_acceptances: { create } }, create };
}

function sandboxAdapter(outcome: {
  accepted: boolean;
  providerReference?: string;
}): SmsProviderAdapter {
  return {
    provider: 'sandbox',
    send: jest.fn(async () => ({
      accepted: outcome.accepted,
      providerReference: outcome.providerReference ?? 'sandbox-ref-0001',
      statusText: outcome.accepted ? 'Success' : 'Rejected',
    })),
  };
}

describe('FR-014 BP-COMMS-PROVIDER-ACCEPT-001: SmsProviderAdapter is the only acceptance writer', () => {
  it('commits tenant-scoped acceptance with its segments when the provider accepts', async () => {
    const { prisma, create } = prismaWith();

    const result = await dispatchThroughAdapter(
      prisma as never,
      sandboxAdapter({ accepted: true }),
      { tenantId: TENANT, phone: PHONE, message: 'Meeting at 9' },
    );

    expect(result.accepted).toBe(true);
    expect(result.recorded).toBe(true);
    expect(create).toHaveBeenCalledWith({
      data: {
        tenant_id: TENANT,
        channel: 'sms',
        provider: 'sandbox',
        provider_reference: 'sandbox-ref-0001',
        segments: 1,
      },
    });
  });

  it('writes no acceptance when the provider refuses the message', async () => {
    const { prisma, create } = prismaWith();

    const result = await dispatchThroughAdapter(
      prisma as never,
      sandboxAdapter({ accepted: false }),
      { tenantId: TENANT, phone: PHONE, message: 'Meeting at 9' },
    );

    expect(result.accepted).toBe(false);
    expect(result.recorded).toBe(false);
    expect(create).not.toHaveBeenCalled();
  });

  it('reports no evidence when the acceptance write fails, never a proven delivery', async () => {
    const { prisma } = prismaWith(true);

    const result = await dispatchThroughAdapter(
      prisma as never,
      sandboxAdapter({ accepted: true }),
      { tenantId: TENANT, phone: PHONE, message: 'Meeting at 9' },
    );

    expect(result.accepted).toBe(true);
    expect(result.recorded).toBe(false);
  });

  it('writes no acceptance without a tenant to scope it to', async () => {
    const { prisma, create } = prismaWith();

    const result = await dispatchThroughAdapter(
      prisma as never,
      sandboxAdapter({ accepted: true }),
      { phone: PHONE, message: 'Meeting at 9' },
    );

    expect(result.recorded).toBe(false);
    expect(create).not.toHaveBeenCalled();
  });
});
