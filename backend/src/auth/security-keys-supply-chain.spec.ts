import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { holdsSecurityKeysCapability } from '../common/capabilities/security-keys-supply-chain.capabilities';
import {
  requireFreshStepUp,
  summariseEvidence,
  pageLimit,
  type EvidenceRow,
} from './security-keys-supply-chain.helper';
import { applyRotationInTx } from './security-key-rotation-apply.helper';
import { SecurityKeyVersionsService } from './security-key-versions.service';
import type { AuthenticatedRequest } from './authenticated-request.interface';
import type { PrismaService } from '../prisma/prisma.service';

const NOW = new Date('2026-11-10T12:00:00Z');
const codeOf = (e: unknown) => (e as DomainException).code;

function evidence(
  kind: string,
  result = 'PASS',
  digest = '1'.repeat(64),
): EvidenceRow {
  return {
    artifact_digest: digest,
    tree_hash: 'b'.repeat(40),
    catalogue_digest: 'c'.repeat(64),
    kind,
    result,
    population_count: 10,
    captured_at: NOW,
  };
}

function tx(request: Record<string, unknown>) {
  return {
    $queryRaw: jest.fn().mockResolvedValue([{ id: request.id }]),
    key_rotation_requests: {
      findUniqueOrThrow: jest.fn().mockResolvedValue(request),
      update: jest
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({ ...request, ...data }),
        ),
    },
    encryption_key_versions: {
      findMany: jest
        .fn()
        .mockResolvedValue([
          {
            key_id: 'k1',
            state: 'ACTIVE',
            created_at: NOW,
            rotated_at: null,
            retire_after: null,
          },
        ]),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      create: jest.fn().mockResolvedValue({}),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
}

const pending = {
  id: '00000000-0000-4000-8000-000000000001',
  purpose: 'BFF_SESSION_CUSTODY',
  requested_key_id: 'k2',
  fingerprint_prefix: 'abcdefabcdef',
  status: 'PENDING_APPROVAL',
  requested_by: 'operator-a',
  requested_at: new Date(NOW.getTime() - 60_000),
  approved_by: null,
  approved_at: null,
};
const approverB = { userId: 'operator-b', tenantId: 't', sessionId: 's' };

describe('security keys supply chain API (feature 80)', () => {
  it('US-80.1 operator capabilities are deny-by-default: no principal holds them until OWNER-GRANT-001', () => {
    expect(holdsSecurityKeysCapability('any-user', 'security.keys.read')).toBe(
      false,
    );
    expect(
      holdsSecurityKeysCapability(undefined, 'security.keys.rotate.approve'),
    ).toBe(false);
    expect(
      holdsSecurityKeysCapability('op', 'security.keys.read', {
        'security.keys.read': ['op'],
        'security.keys.rotate.request': [],
        'security.keys.rotate.approve': [],
        'security.release_evidence.read': [],
      }),
    ).toBe(true);
  });

  it('US-80.1 GET /security/keys refuses a tenant admin before any read', async () => {
    const findMany = jest.fn();
    const svc = new SecurityKeyVersionsService({
      encryption_key_versions: { findMany },
    } as unknown as PrismaService);
    const req = {
      user: { sub: 'u', tenant_id: 't', role: 'admin' },
    } as unknown as AuthenticatedRequest;
    await expect(svc.list(req, {})).rejects.toMatchObject({
      code: ErrorCode.SECURITY_CAPABILITY_DENIED,
    });
    expect(findMany).not.toHaveBeenCalled();
  });

  it('FR-003 step-up must be younger than 5 minutes', () => {
    expect(() =>
      requireFreshStepUp(new Date(NOW.getTime() - 60_000), NOW),
    ).not.toThrow();
    for (const at of [
      null,
      new Date(NOW.getTime() - 6 * 60_000),
      new Date(NOW.getTime() + 60_000),
    ]) {
      try {
        requireFreshStepUp(at, NOW);
        throw new Error('passed');
      } catch (e) {
        expect(codeOf(e)).toBe(ErrorCode.SECURITY_STEP_UP_REQUIRED);
      }
    }
  });

  it('FR-003 a second operator applies the rotation: old ACTIVE demoted, new ACTIVE added, audited', async () => {
    const t = tx(pending);
    const out = await applyRotationInTx(t as never, approverB, pending.id, NOW);
    expect(out.status).toBe('APPLIED');
    expect(t.encryption_key_versions.updateMany).toHaveBeenCalledWith({
      where: { purpose: 'BFF_SESSION_CUSTODY', state: 'ACTIVE' },
      data: { state: 'DECRYPT_ONLY', rotated_at: NOW },
    });
    expect(
      t.encryption_key_versions.create.mock.calls[0][0].data,
    ).toMatchObject({ key_id: 'k2', state: 'ACTIVE' });
    expect(t.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      action: 'key.rotated',
    });
    expect(
      JSON.stringify(t.audit_logs.create.mock.calls[0][0].data),
    ).not.toMatch(/secret|material/i);
  });

  it('FR-003 the requester cannot approve their own rotation', async () => {
    const t = tx(pending);
    await expect(
      applyRotationInTx(
        t as never,
        { ...approverB, userId: 'operator-a' },
        pending.id,
        NOW,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.SECURITY_ROTATION_SELF_APPROVAL,
    });
    expect(t.encryption_key_versions.create).not.toHaveBeenCalled();
  });

  it('FR-003 a request older than 24 hours expires instead of applying', async () => {
    const t = tx({
      ...pending,
      requested_at: new Date(NOW.getTime() - 25 * 3_600_000),
    });
    await expect(
      applyRotationInTx(t as never, approverB, pending.id, NOW),
    ).rejects.toMatchObject({
      code: ErrorCode.SECURITY_ROTATION_EXPIRED,
    });
    expect(t.key_rotation_requests.update).toHaveBeenCalledWith({
      where: { id: pending.id },
      data: { status: 'EXPIRED' },
    });
  });

  it('US-80.4 release evidence reports the verified artifact digest only after post-activation deployment verification', () => {
    const before = summariseEvidence('portal', [
      evidence('SBOM'),
      evidence('PROVENANCE'),
      evidence('SCAN'),
    ]);
    expect(before.verified_artifact_digest).toBeNull();
    expect(before.complete).toBe(false);
    const after = summariseEvidence('portal', [
      evidence('DEPLOYMENT'),
      evidence('SBOM'),
      evidence('PROVENANCE'),
      evidence('SCAN'),
    ]);
    expect(after.verified_artifact_digest).toBe('1'.repeat(64));
    expect(after.complete).toBe(true);
    const failed = summariseEvidence('portal', [
      evidence('DEPLOYMENT', 'FAIL'),
      evidence('SBOM'),
    ]);
    expect(failed.verified_artifact_digest).toBeNull();
  });

  it('US-80.3 no evidence is EVIDENCE_MISSING, never a pass', () => {
    expect(() => summariseEvidence('backend', [])).toThrow(DomainException);
    try {
      summariseEvidence('backend', []);
    } catch (e) {
      expect(codeOf(e)).toBe(ErrorCode.SECURITY_EVIDENCE_MISSING);
    }
  });

  it('lists are bounded at 100 with a default of 25', () => {
    expect(pageLimit(undefined)).toBe(25);
    expect(pageLimit(1000)).toBe(100);
    expect(pageLimit(0)).toBe(25);
  });
});
