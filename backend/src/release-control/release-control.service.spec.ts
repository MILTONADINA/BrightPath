import { ReleaseControlService } from './release-control.service';
import { ReleaseDisableStateService } from './release-disable-state.service';
import { releaseRequestDigest } from './release-control-runtime.helper';

const INTENT = '3f1c2b4a-5d6e-4f70-8a9b-0c1d2e3f4a5b';
const TENANT = '9a1c2b4a-5d6e-4f70-8a9b-0c1d2e3f4a5b';

function receiptRow(over: Record<string, unknown> = {}) {
  return {
    id: 'r-1',
    intent_id: INTENT,
    action: 'ACTIVATE',
    result: 'DENIED',
    reasons: ['TCB_NOT_ESTABLISHED'],
    manifest_id: 'm-1',
    generation: null,
    request_digest: 'x',
    created_at: new Date('2026-11-10T00:00:00Z'),
    ...over,
  };
}

function prismaMock() {
  const prisma: Record<string, any> = {
    release_admission_receipts: {
      findUnique: jest.fn().mockResolvedValue(null),
      create: jest.fn(async ({ data }) => receiptRow({ ...data, id: 'r-new' })),
      findMany: jest.fn().mockResolvedValue([]),
    },
    release_profile_manifests: {
      findUnique: jest.fn().mockResolvedValue(null),
      create: jest.fn(),
    },
    release_operation_catalogue: { findMany: jest.fn().mockResolvedValue([]) },
    release_control_state: {
      findUnique: jest
        .fn()
        .mockResolvedValue({
          id: 1,
          active_generation: 0,
          active_manifest_id: null,
        }),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
  };
  prisma.$transaction = jest.fn(async (fn: (tx: unknown) => unknown) =>
    fn(prisma),
  );
  return prisma;
}

function build(prisma = prismaMock()) {
  const disable = new ReleaseDisableStateService(prisma as never);
  return {
    svc: new ReleaseControlService(prisma as never, disable),
    prisma,
    disable,
  };
}

describe('FR-015 operator-only release-control operations', () => {
  it('FR-015 activation fails closed without an approved boot policy and records a DENIED receipt', async () => {
    const { svc, prisma } = build();
    prisma.release_profile_manifests.findUnique.mockResolvedValue({
      manifest_id: 'm-1',
      generation: 1,
      signer_set: ['k'],
    });
    const dto = {
      intent_id: INTENT,
      manifest_id: 'm-1',
      expected_prior_generation: 0,
    };
    await expect(svc.activate(dto, 'op-1')).rejects.toMatchObject({
      status: 503,
      response: expect.objectContaining({
        code: 'RELEASE.AUTHORITY.UNAVAILABLE',
      }),
    });
    const created =
      prisma.release_admission_receipts.create.mock.calls[0][0].data;
    expect(created).toMatchObject({ action: 'ACTIVATE', result: 'DENIED' });
    expect(created.reasons).toEqual(
      expect.arrayContaining([
        'TCB_NOT_ESTABLISHED',
        'KEY_REGISTRY_UNAVAILABLE',
        'UNKNOWN_KEY',
      ]),
    );
    expect(prisma.release_control_state.updateMany).not.toHaveBeenCalled();
  });

  it('FR-015 a replayed intent returns the recorded outcome without a second transition', async () => {
    const { svc, prisma } = build();
    const dto = {
      intent_id: INTENT,
      manifest_id: 'm-1',
      expected_prior_generation: 0,
    };
    prisma.release_admission_receipts.findUnique.mockResolvedValue(
      receiptRow({ request_digest: releaseRequestDigest('ACTIVATE', dto) }),
    );
    await expect(svc.activate(dto, 'op-1')).rejects.toMatchObject({
      status: 503,
    });
    expect(prisma.release_admission_receipts.create).not.toHaveBeenCalled();
  });

  it('FR-015 the same intent with different content is a conflict', async () => {
    const { svc, prisma } = build();
    prisma.release_admission_receipts.findUnique.mockResolvedValue(
      receiptRow({ request_digest: 'other' }),
    );
    await expect(
      svc.activate(
        { intent_id: INTENT, manifest_id: 'm-1', expected_prior_generation: 0 },
        'op-1',
      ),
    ).rejects.toMatchObject({
      status: 409,
      response: expect.objectContaining({
        code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
      }),
    });
  });

  it('FR-015 admission refuses an unsigned manifest with typed reasons and keeps no body', async () => {
    const { svc, prisma } = build();
    await expect(
      svc.admit(
        {
          intent_id: INTENT,
          target_tenant_id: TENANT,
          manifest: { manifest_id: 'm-9' },
        },
        'op-1',
      ),
    ).rejects.toMatchObject({
      status: 422,
      response: expect.objectContaining({ code: 'RELEASE.MANIFEST.REFUSED' }),
    });
    const data = prisma.release_admission_receipts.create.mock.calls[0][0].data;
    expect(data.reasons).toContain('SCHEMA_INVALID');
    expect(JSON.stringify(data)).not.toContain('manifest_body');
    expect(prisma.release_profile_manifests.create).not.toHaveBeenCalled();
  });

  it('FR-015 emergency disable applies the local policy and records a durable receipt', async () => {
    const { svc, prisma, disable } = build();
    const result = await svc.emergencyDisable(
      { intent_id: INTENT, reason: 'incident' },
      'op-1',
    );
    expect(result).toMatchObject({ result: 'DISABLED', durable: true });
    expect(prisma.release_control_state.update).toHaveBeenCalled();
    await expect(disable.isDisabled()).resolves.toBe(true);
  });

  it('FR-015 emergency disable still works when the durable store is unavailable', async () => {
    const prisma = prismaMock();
    prisma.release_admission_receipts.findUnique.mockRejectedValue(
      new Error('store down'),
    );
    const { svc, disable } = build(prisma);
    const result = await svc.emergencyDisable(
      { intent_id: INTENT, reason: 'incident' },
      'op-1',
    );
    expect(result).toMatchObject({
      result: 'DISABLED',
      durable: false,
      reasons: ['DURABLE_STORE_UNAVAILABLE'],
    });
    await expect(disable.isDisabled()).resolves.toBe(true);
  });

  it('FR-015 receipts list is bounded to 100 and redacted', async () => {
    const { svc, prisma } = build();
    prisma.release_admission_receipts.findMany.mockResolvedValue([
      receiptRow(),
    ]);
    const page = await svc.listReceipts({ limit: 500 });
    expect(
      prisma.release_admission_receipts.findMany.mock.calls[0][0].take,
    ).toBe(101);
    expect(page.items[0]).not.toHaveProperty('request_digest');
    expect(page.next_cursor).toBeNull();
  });
});

describe('FR-015 disable state never re-enables on a store outage', () => {
  it('FR-015 keeps the last known disabled state when the read fails', async () => {
    const prisma = prismaMock();
    const state = new ReleaseDisableStateService(prisma as never);
    prisma.release_control_state.findUnique.mockResolvedValueOnce({
      emergency_disabled: true,
    });
    await expect(state.isDisabled(10_000)).resolves.toBe(true);
    prisma.release_control_state.findUnique.mockRejectedValueOnce(
      new Error('down'),
    );
    await expect(state.isDisabled(30_000)).resolves.toBe(true);
  });
});
