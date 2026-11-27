import { ProviderDecisionsService } from './provider-decisions.service';
import { ErrorCode } from '../common/errors/error-codes';

const NOW = new Date('2026-11-10T12:00:00Z');

function row(over: Record<string, unknown> = {}) {
  return {
    id: 'dec-1',
    tenant_id: 't1',
    catalogue_operation_id: 'finance.collection.mobile_money',
    provider: 'mpesa',
    product_version: 'daraja-v1',
    country: 'KE',
    currency: 'KES',
    account_ref: 'acct-1',
    signing_key_ref: null,
    environment: 'sandbox',
    status: 'SANDBOX_VERIFIED',
    evidence_digest: 'sha256:x',
    evidence: [
      {
        kind: 'account_contract',
        digest: 'd1',
        environment: 'sandbox',
        valid_to: '2027-01-01T00:00:00Z',
      },
    ],
    required_evidence: ['account_contract'],
    admitted_purposes: [],
    valid_from: new Date('2026-01-01T00:00:00Z'),
    valid_to: null,
    created_at: NOW,
    ...over,
  };
}

const REQ = {
  catalogue_operation_id: 'finance.collection.mobile_money',
  provider: 'mpesa',
  product_version: 'daraja-v1',
  country: 'KE',
  currency: 'KES',
  account_ref: 'acct-1',
  signing_key_ref: null,
  environment: 'sandbox' as const,
};

function setup(rows: any[]) {
  const prisma: any = {
    integration_provider_decisions: {
      findMany: jest.fn().mockResolvedValue(rows),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
  return { prisma, service: new ProviderDecisionsService(prisma) };
}

describe('US-73.5 provider decisions service', () => {
  it('FR-013 scopes every read to the tenant or the control-plane catalogue', async () => {
    const { prisma, service } = setup([row()]);
    await service.evaluate('t1', REQ, NOW);
    const where =
      prisma.integration_provider_decisions.findMany.mock.calls[0][0].where;
    expect(where.AND[0]).toEqual({
      OR: [{ tenant_id: 't1' }, { tenant_id: null }],
    });
    expect(
      prisma.integration_provider_decisions.findMany.mock.calls[0][0].take,
    ).toBeLessThanOrEqual(100);
  });

  it('FR-018 admits the exact operation and refuses another currency with 403', async () => {
    const { service } = setup([row()]);
    await expect(service.assertAdmitted('t1', REQ, NOW)).resolves.toBe('dec-1');
    await expect(
      service.assertAdmitted('t1', { ...REQ, currency: 'UGX' }, NOW),
    ).rejects.toMatchObject({
      code: ErrorCode.PROVIDER_OPERATION_NOT_ADMITTED,
    });
  });

  it('FR-014 stale evidence answers PROVIDER.EVIDENCE.STALE (409)', async () => {
    const { service } = setup([
      row({
        evidence: [
          {
            kind: 'account_contract',
            digest: 'd',
            valid_to: '2026-02-01T00:00:00Z',
          },
        ],
      }),
    ]);
    await expect(service.assertAdmitted('t1', REQ, NOW)).rejects.toMatchObject({
      code: ErrorCode.PROVIDER_EVIDENCE_STALE,
    });
  });

  it('FR-019 / SC-006 zero decisions advertise zero operations and status is CANDIDATE', async () => {
    const { service } = setup([]);
    await expect(service.advertised('t1', 'mpesa', NOW)).resolves.toEqual([]);
    await expect(service.status('t1', 'mpesa', NOW)).resolves.toBe('CANDIDATE');
  });

  it('FR-021 a sandbox decision projects SANDBOX, never ENABLED', async () => {
    const { service } = setup([row()]);
    await expect(service.status('t1', 'mpesa', NOW)).resolves.toBe('SANDBOX');
    await expect(service.advertised('t1', 'mpesa', NOW)).resolves.toEqual([]);
  });

  it('an unknown status or evidence kind can never admit', async () => {
    const { service } = setup([
      row({ status: 'ENABLED_BY_HAND' }),
      row({ id: 'dec-2', required_evidence: ['mystery'] }),
    ]);
    await expect(service.evaluate('t1', REQ, NOW)).resolves.toMatchObject({
      kind: 'deny',
    });
  });

  it('FR-020 invalidates only tenant decisions whose binding changed', async () => {
    const { prisma, service } = setup([
      row(),
      row({ id: 'dec-2', account_ref: 'acct-new' }),
    ]);
    await expect(
      service.invalidateOnChange(
        't1',
        { provider: 'mpesa', account_ref: 'acct-new' },
        'account_changed',
        NOW,
      ),
    ).resolves.toBe(1);
    const call =
      prisma.integration_provider_decisions.updateMany.mock.calls[0][0];
    expect(call.where).toMatchObject({
      tenant_id: 't1',
      id: { in: ['dec-1'] },
    });
    expect(call.data).toMatchObject({
      status: 'INVALIDATED',
      invalidated_reason: 'account_changed',
    });
  });

  it('returns zero when a binding change matches no tenant decision', async () => {
    const { prisma, service } = setup([row({ account_ref: 'acct-new' })]);
    await expect(
      service.invalidateOnChange(
        't1',
        { provider: 'mpesa', account_ref: 'acct-new' },
        'account_changed',
        NOW,
      ),
    ).resolves.toBe(0);
    expect(
      prisma.integration_provider_decisions.updateMany,
    ).not.toHaveBeenCalled();
  });

  it('invalidates every tenant decision for a disconnected provider', async () => {
    const { prisma, service } = setup([]);
    prisma.integration_provider_decisions.updateMany.mockResolvedValueOnce({
      count: 3,
    });
    await expect(
      service.invalidateAllForProvider('t1', 'mpesa', 'disconnected', NOW),
    ).resolves.toBe(3);
    expect(
      prisma.integration_provider_decisions.updateMany,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: 't1', provider: 'mpesa' }),
        data: expect.objectContaining({
          status: 'INVALIDATED',
          invalidated_reason: 'disconnected',
        }),
      }),
    );
  });

  it('list is keyset paged at most 100 and secret-free', async () => {
    const { prisma, service } = setup([row(), row({ id: 'dec-2' })]);
    const page = await service.list('t1', 1);
    expect(page.next_cursor).toBe('dec-1');
    expect(page.data[0]).not.toHaveProperty('evidence');
    expect(page.data[0]).not.toHaveProperty('account_ref');
    await service.list('t1', 500);
    expect(
      prisma.integration_provider_decisions.findMany.mock.calls[1][0].take,
    ).toBe(101);
  });
});
