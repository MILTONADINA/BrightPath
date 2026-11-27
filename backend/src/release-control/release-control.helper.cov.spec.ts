import {
  buildManifestContext,
  commitActivation,
  manifestDigestOf,
  recordAdmission,
} from './release-control.helper';
import { ErrorCode } from '../common/errors/error-codes';

const manifest = (over: object = {}) =>
  ({
    manifest_id: 'm1',
    generation: 5,
    artifact_digest: 'ad',
    catalogue_digest: 'cd',
    signatures: [{ key_id: 'k1' }, { key_id: 'k2' }],
    tenant_ids: ['t1'],
    activate_operation_ids: ['op1', 'op2'],
    effective_from: '2026-01-01T00:00:00Z',
    effective_to: '2026-12-31T00:00:00Z',
    ...over,
  }) as never;

const receipt = {
  intent_id: 'i1',
  action: 'ACTIVATE',
  result: 'ADMITTED',
  reasons: [],
  request_digest: 'rd',
  actor_user_id: 'u1',
} as never;

describe('release control helper persistence', () => {
  it('refuses a manifest that lists too many operations before any read', async () => {
    const db = { release_operation_catalogue: { findMany: jest.fn() } };
    const ids = Array.from({ length: 100_000 }, (_, i) => `op${i}`);
    await expect(
      buildManifestContext(
        db as never,
        manifest({ activate_operation_ids: ids }),
        't1',
        new Date(),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.VALIDATION_FIELD_INVALID,
    });
    expect(db.release_operation_catalogue.findMany).not.toHaveBeenCalled();
  });

  it('recordAdmission appends the manifest and its receipt in one transaction', async () => {
    const tx = {
      release_profile_manifests: { create: jest.fn() },
      release_admission_receipts: {
        create: jest.fn().mockResolvedValue({ id: 'r1' }),
      },
    };
    const prisma = {
      $transaction: jest.fn((fn: (t: unknown) => unknown) => fn(tx)),
    };
    await expect(
      recordAdmission(prisma as never, manifest(), 'digest', receipt),
    ).resolves.toEqual({ id: 'r1' });
    expect(
      tx.release_profile_manifests.create.mock.calls[0][0].data,
    ).toMatchObject({
      manifest_id: 'm1',
      generation: 5,
      signer_set: ['k1', 'k2'],
      tenant_ids: ['t1'],
      operation_ids: ['op1', 'op2'],
      manifest_digest: 'digest',
    });
    expect(
      tx.release_profile_manifests.create.mock.calls[0][0].data.effective_to,
    ).toEqual(new Date('2026-12-31T00:00:00Z'));
    expect(tx.release_admission_receipts.create).toHaveBeenCalledTimes(1);
  });

  function activation(state: unknown, count: number) {
    const tx = {
      release_control_state: {
        findUnique: jest.fn().mockResolvedValue(state),
        updateMany: jest.fn().mockResolvedValue({ count }),
      },
      release_admission_receipts: {
        create: jest.fn().mockResolvedValue({ id: 'r2' }),
      },
    };
    return {
      tx,
      prisma: {
        $transaction: jest.fn((fn: (t: unknown) => unknown) => fn(tx)),
      },
    };
  }
  const target = { manifest_id: 'm1', generation: 6 };

  it('commitActivation moves state only from the generation the caller saw', async () => {
    const { tx, prisma } = activation(
      { active_generation: 5, active_manifest_id: 'm0' },
      1,
    );
    await expect(
      commitActivation(prisma as never, target, 5, receipt),
    ).resolves.toEqual({ id: 'r2' });
    expect(
      tx.release_control_state.updateMany.mock.calls[0][0].where,
    ).toMatchObject({ active_generation: 5 });
    expect(
      tx.release_admission_receipts.create.mock.calls[0][0].data,
    ).toMatchObject({ manifest_id: 'm1', generation: 6 });
  });

  it('commitActivation conflicts when the state generation differs from the expected prior', async () => {
    const { tx, prisma } = activation(
      { active_generation: 9, active_manifest_id: 'mx' },
      1,
    );
    await expect(
      commitActivation(prisma as never, target, 5, receipt),
    ).rejects.toMatchObject({ code: ErrorCode.RELEASE_STATE_CONFLICT });
    expect(tx.release_control_state.updateMany).not.toHaveBeenCalled();
    expect(tx.release_admission_receipts.create).not.toHaveBeenCalled();
  });

  it('commitActivation conflicts when the compare-and-swap moves no row', async () => {
    const { tx, prisma } = activation(
      { active_generation: 5, active_manifest_id: 'm0' },
      0,
    );
    await expect(
      commitActivation(prisma as never, target, 5, receipt),
    ).rejects.toMatchObject({ code: ErrorCode.RELEASE_STATE_CONFLICT });
    expect(tx.release_admission_receipts.create).not.toHaveBeenCalled();
  });

  it('manifestDigestOf is a stable sha256 of the canonical manifest', () => {
    const a = manifestDigestOf(manifest());
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(manifestDigestOf(manifest())).toBe(a);
    expect(manifestDigestOf(manifest({ generation: 6 }))).not.toBe(a);
  });

  function ctxDb(state: unknown, seen: unknown) {
    return {
      release_operation_catalogue: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ catalogue_operation_id: 'op1' }]),
      },
      release_control_state: { findUnique: jest.fn().mockResolvedValue(state) },
      release_profile_manifests: {
        findUnique: jest.fn().mockResolvedValue(seen),
      },
    };
  }

  it('builds the validation context from server-side facts only', async () => {
    const db = ctxDb({ active_generation: 4 }, { manifest_id: 'm1' });
    const ctx = await buildManifestContext(
      db as never,
      manifest({ authority: { authority_id: 'a1' } }),
      't1',
      new Date('2026-06-01'),
    );
    expect(ctx.expected_tenant_id).toBe('t1');
    expect(ctx.current_generation).toBe(4);
    expect(ctx.seen_manifest_ids.has('m1')).toBe(true);
    expect(ctx.audit_receipt_retainable).toBe(true);
    expect([...ctx.catalogue_ids]).toEqual(['op1']);
    expect(
      db.release_operation_catalogue.findMany.mock.calls[0][0].where,
    ).toEqual({ catalogue_operation_id: { in: ['op1', 'op2'] } });
  });

  it('with no state row the generation is unbounded, nothing is retainable and no manifest is seen', async () => {
    const db = ctxDb(null, null);
    const ctx = await buildManifestContext(
      db as never,
      manifest({ activate_operation_ids: undefined }),
      't1',
      new Date(),
    );
    expect(ctx.current_generation).toBe(Number.MAX_SAFE_INTEGER);
    expect(ctx.audit_receipt_retainable).toBe(false);
    expect(ctx.seen_manifest_ids.size).toBe(0);
    expect(
      db.release_operation_catalogue.findMany.mock.calls[0][0].where,
    ).toEqual({ catalogue_operation_id: { in: [] } });
  });
});
