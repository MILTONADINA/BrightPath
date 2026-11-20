import 'reflect-metadata';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { ReleaseControlController } from './release-control.controller';
import { ReleaseControlService } from './release-control.service';
import { ReleaseDisableStateService } from './release-disable-state.service';
import { releaseRequestDigest } from './release-control-runtime.helper';

const INTENT = '3f1c2b4a-5d6e-4f70-8a9b-0c1d2e3f4a5b';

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
      findUnique: jest.fn().mockResolvedValue({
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

const ROW = 'BP-RELEASE-MANIFEST-001 BP-RELEASE-TCB-001';

describe('feature 39 release-control operations row', () => {
  const controllerProto =
    ReleaseControlController.prototype as unknown as Record<string, unknown>;
  const ops: [string, string][] = [
    ['admit', 'release.control.admit_manifest'],
    ['activate', 'release.control.activate_manifest'],
    ['rollback', 'release.control.rollback_manifest'],
    ['emergencyDisable', 'release.control.emergency_disable'],
    ['listReceipts', 'release.control.list_receipts'],
  ];

  it(`${ROW} FR-015: release-control operations are operator-only, short-tier throttled, intent-idempotent and ZERO_OR_ONE`, () => {
    for (const [handler, id] of ops) {
      const fn = controllerProto[handler] as object;
      expect({
        handler,
        limit: Reflect.getMetadata('THROTTLER:LIMITshort', fn),
      }).toEqual({ handler, limit: 5 });
      expect(Reflect.getMetadata('THROTTLER:TTLshort', fn)).toBe(1000);
      const entry = RELEASE_CATALOGUE_ENTRIES.find(
        (e) => e.catalogue_operation_id === id,
      )!;
      expect(entry.operation_class).toBe('RELEASE_CONTROL');
      expect(entry.binding).toMatch(/\/release-control\//);
      if (handler !== 'listReceipts') {
        expect(entry.effect_class).toBe('ZERO_OR_ONE');
        expect(entry.idempotency).toBe('INTENT_ID');
      }
    }
    expect(Reflect.getMetadata('path', ReleaseControlController)).toBe(
      'release-control',
    );
    expect(
      JSON.stringify(Reflect.getMetadata('roles', ReleaseControlController)),
    ).toMatch(/platform_admin/);
  });

  it(`${ROW} FR-015: an intent replays its recorded outcome, a changed intent conflicts, and emergency disable survives a store outage`, async () => {
    const replay = build();
    const dto = {
      intent_id: INTENT,
      manifest_id: 'm-1',
      expected_prior_generation: 0,
    };
    replay.prisma.release_admission_receipts.findUnique.mockResolvedValue(
      receiptRow({ request_digest: releaseRequestDigest('ACTIVATE', dto) }),
    );
    await expect(replay.svc.activate(dto, 'op-1')).rejects.toMatchObject({
      status: 503,
    });
    expect(
      replay.prisma.release_admission_receipts.create,
    ).not.toHaveBeenCalled();

    const conflict = build();
    conflict.prisma.release_admission_receipts.findUnique.mockResolvedValue(
      receiptRow({ request_digest: 'other' }),
    );
    await expect(conflict.svc.activate(dto, 'op-1')).rejects.toMatchObject({
      status: 409,
    });

    const down = prismaMock();
    down.release_admission_receipts.findUnique.mockRejectedValue(
      new Error('store down'),
    );
    down.release_control_state.findUnique.mockRejectedValue(
      new Error('state down'),
    );
    const outage = build(down);
    await expect(
      outage.svc.emergencyDisable(
        { intent_id: INTENT, reason: 'incident' },
        'op-1',
      ),
    ).resolves.toMatchObject({ result: 'DISABLED', durable: false });
    await expect(outage.disable.isDisabled()).resolves.toBe(true);
    // Activation under the same outage is refused (never re-enabled or applied).
    await expect(outage.svc.activate(dto, 'op-1')).rejects.toBeDefined();
    expect(down.release_control_state.updateMany).not.toHaveBeenCalled();
  });
});
