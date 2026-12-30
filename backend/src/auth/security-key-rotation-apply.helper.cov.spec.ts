import { NotFoundException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import { applyRotationInTx } from './security-key-rotation-apply.helper';

const NOW = new Date('2026-06-01T12:00:00Z');
const approver = { userId: 'approver', tenantId: 't1', sessionId: 's' };
const request = (over: Record<string, unknown> = {}) => ({
  id: 'r1',
  purpose: 'BFF_SESSION_CUSTODY',
  requested_key_id: 'new-key',
  status: 'PENDING_APPROVAL',
  requested_by: 'requester',
  requested_at: new Date(NOW.getTime() - 60_000),
  approved_at: null,
  approved_by: null,
  fingerprint_prefix: 'ab',
  ...over,
});
function tx(
  req: Record<string, unknown>,
  versions: unknown[] = [],
  locked = [{ id: 'r1' }],
) {
  return {
    $queryRaw: jest.fn().mockResolvedValue(locked),
    key_rotation_requests: {
      findUniqueOrThrow: jest.fn().mockResolvedValue(req),
      update: jest
        .fn()
        .mockImplementation(({ data }) => Promise.resolve({ ...req, ...data })),
    },
    encryption_key_versions: {
      findMany: jest.fn().mockResolvedValue(versions),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      create: jest.fn().mockResolvedValue({}),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
}
const code = (p: Promise<unknown>) =>
  p.then(
    () => null,
    (e) => (e as { code?: string }).code ?? e,
  );

describe('applyRotationInTx guards', () => {
  it('throws NotFound when the request row cannot be locked', async () => {
    const t = tx(request(), [], []);
    await expect(
      applyRotationInTx(t as never, approver, 'r1', NOW),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(t.key_rotation_requests.findUniqueOrThrow).not.toHaveBeenCalled();
  });

  it('replays an already-applied request for the same approver without writes', async () => {
    const t = tx(
      request({ status: 'APPLIED', approved_by: 'approver', approved_at: NOW }),
    );
    const out = await applyRotationInTx(t as never, approver, 'r1', NOW);
    expect(out).toMatchObject({
      id: 'r1',
      status: 'APPLIED',
      approved_at: NOW.toISOString(),
    });
    expect(t.encryption_key_versions.create).not.toHaveBeenCalled();
    expect(t.audit_logs.create).not.toHaveBeenCalled();
  });

  it('refuses a different approver of an already-applied request', async () => {
    const t = tx(request({ status: 'APPLIED', approved_by: 'someone-else' }));
    expect(await code(applyRotationInTx(t as never, approver, 'r1', NOW))).toBe(
      ErrorCode.SECURITY_KEY_VERSION_UNAVAILABLE,
    );
  });

  it('refuses self approval', async () => {
    const t = tx(request({ requested_by: 'approver' }));
    expect(await code(applyRotationInTx(t as never, approver, 'r1', NOW))).toBe(
      ErrorCode.SECURITY_ROTATION_SELF_APPROVAL,
    );
  });

  it('marks a stale pending request EXPIRED and refuses it', async () => {
    const t = tx(
      request({ requested_at: new Date(NOW.getTime() - 25 * 3600 * 1000) }),
    );
    expect(await code(applyRotationInTx(t as never, approver, 'r1', NOW))).toBe(
      ErrorCode.SECURITY_ROTATION_EXPIRED,
    );
    expect(t.key_rotation_requests.update).toHaveBeenCalledWith({
      where: { id: 'r1' },
      data: { status: 'EXPIRED' },
    });
  });

  it('refuses a non-pending request without rewriting its status', async () => {
    const t = tx(request({ status: 'REJECTED' }));
    expect(await code(applyRotationInTx(t as never, approver, 'r1', NOW))).toBe(
      ErrorCode.SECURITY_ROTATION_EXPIRED,
    );
    expect(t.key_rotation_requests.update).not.toHaveBeenCalled();
  });

  it('refuses when the key id is already used by a non-active version', async () => {
    const t = tx(request(), [
      {
        key_id: 'new-key',
        state: 'DECRYPT_ONLY',
        created_at: NOW,
        rotated_at: null,
        retire_after: null,
      },
    ]);
    expect(await code(applyRotationInTx(t as never, approver, 'r1', NOW))).toBe(
      ErrorCode.SECURITY_KEY_VERSION_UNAVAILABLE,
    );
    expect(t.encryption_key_versions.create).not.toHaveBeenCalled();
  });

  it('applies a replayed plan (key already ACTIVE) without demoting or creating versions', async () => {
    const t = tx(request(), [
      {
        key_id: 'new-key',
        state: 'ACTIVE',
        created_at: NOW,
        rotated_at: null,
        retire_after: null,
      },
    ]);
    const out = await applyRotationInTx(t as never, approver, 'r1', NOW);
    expect(out.status).toBe('APPLIED');
    expect(t.encryption_key_versions.updateMany).not.toHaveBeenCalled();
    expect(t.encryption_key_versions.create).not.toHaveBeenCalled();
    expect(t.audit_logs.create).toHaveBeenCalledTimes(1);
  });
});
