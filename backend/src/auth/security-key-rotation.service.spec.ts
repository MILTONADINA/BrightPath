jest.mock(
  '../common/capabilities/security-keys-supply-chain.capabilities',
  () => ({
    holdsSecurityKeysCapability: jest.fn(),
  }),
);
jest.mock('./session-reauth-proof.helper', () => ({
  findRecentSessionReauthProof: jest.fn(),
}));
jest.mock('./security-key-rotation-apply.helper', () => ({
  applyRotationInTx: jest.fn(),
}));

import { SecurityKeyRotationService } from './security-key-rotation.service';
import { holdsSecurityKeysCapability } from '../common/capabilities/security-keys-supply-chain.capabilities';
import { findRecentSessionReauthProof } from './session-reauth-proof.helper';
import { applyRotationInTx } from './security-key-rotation-apply.helper';
import { ErrorCode } from '../common/errors/error-codes';

const NOW = new Date('2026-06-01T12:00:00Z');
const req = (
  user: Record<string, unknown> = {
    sub: 'u-1',
    tenant_id: 't-1',
    sessionId: 's-1',
  },
) => ({ user }) as never;
const dto = {
  intent_id: 'i-1',
  purpose: 'JWT_SIGNING',
  requested_key_id: 'k-2',
  fingerprint_prefix: 'abcd',
} as never;
const rotationRow = (over: Record<string, unknown> = {}) => ({
  id: 'r-1',
  intent_id: 'i-1',
  purpose: 'JWT_SIGNING',
  requested_key_id: 'k-2',
  fingerprint_prefix: 'abcd',
  status: 'PENDING_APPROVAL',
  requested_at: NOW,
  approved_at: null,
  ...over,
});

function setup() {
  const prisma = {
    key_rotation_requests: { findFirst: jest.fn(), create: jest.fn() },
    $transaction: jest.fn((fn: (tx: unknown) => unknown) => fn('tx')),
  };
  (holdsSecurityKeysCapability as jest.Mock).mockReturnValue(true);
  (findRecentSessionReauthProof as jest.Mock).mockResolvedValue({
    authenticated_at: new Date(NOW.getTime() - 60_000),
  });
  return { prisma, svc: new SecurityKeyRotationService(prisma as never) };
}

describe('SecurityKeyRotationService', () => {
  afterEach(() => jest.clearAllMocks());

  it('denies a request without tenant principal', async () => {
    const { svc } = setup();
    await expect(
      svc.request(req({ sub: 'u' }), dto, NOW),
    ).rejects.toMatchObject({
      code: ErrorCode.SECURITY_CAPABILITY_DENIED,
    });
  });

  it('denies a principal without the capability', async () => {
    const { svc, prisma } = setup();
    (holdsSecurityKeysCapability as jest.Mock).mockReturnValue(false);
    await expect(svc.request(req(), dto, NOW)).rejects.toMatchObject({
      code: ErrorCode.SECURITY_CAPABILITY_DENIED,
    });
    expect(prisma.key_rotation_requests.create).not.toHaveBeenCalled();
  });

  it('requires a step-up; no session means no proof', async () => {
    const { svc } = setup();
    await expect(
      svc.request(req({ sub: 'u', tenant_id: 't' }), dto, NOW),
    ).rejects.toMatchObject({ code: ErrorCode.SECURITY_STEP_UP_REQUIRED });
    expect(findRecentSessionReauthProof).not.toHaveBeenCalled();
    (findRecentSessionReauthProof as jest.Mock).mockResolvedValue(null);
    await expect(svc.request(req(), dto, NOW)).rejects.toMatchObject({
      code: ErrorCode.SECURITY_STEP_UP_REQUIRED,
    });
  });

  it('creates a PENDING_APPROVAL request', async () => {
    const { svc, prisma } = setup();
    prisma.key_rotation_requests.findFirst.mockResolvedValue(null);
    prisma.key_rotation_requests.create.mockResolvedValue(rotationRow());
    await expect(svc.request(req(), dto, NOW)).resolves.toMatchObject({
      id: 'r-1',
      status: 'PENDING_APPROVAL',
      approved_at: null,
    });
    expect(
      prisma.key_rotation_requests.create.mock.calls[0][0].data,
    ).toMatchObject({
      requested_by: 'u-1',
      status: 'PENDING_APPROVAL',
    });
  });

  it('replays an identical prior request', async () => {
    const { svc, prisma } = setup();
    prisma.key_rotation_requests.findFirst.mockResolvedValue(rotationRow());
    await expect(svc.request(req(), dto, NOW)).resolves.toMatchObject({
      id: 'r-1',
    });
    expect(prisma.key_rotation_requests.create).not.toHaveBeenCalled();
  });

  it.each([
    { intent_id: 'other' },
    { purpose: 'OTHER' },
    { requested_key_id: 'k-9' },
    { fingerprint_prefix: 'ffff' },
  ])('refuses a conflicting prior request %o', async (over) => {
    const { svc, prisma } = setup();
    prisma.key_rotation_requests.findFirst.mockResolvedValue(rotationRow(over));
    await expect(svc.request(req(), dto, NOW)).rejects.toMatchObject({
      code: ErrorCode.SECURITY_KEY_VERSION_UNAVAILABLE,
    });
  });

  it('approve applies the rotation inside a transaction', async () => {
    const { svc, prisma } = setup();
    (applyRotationInTx as jest.Mock).mockResolvedValue({
      id: 'r-1',
      status: 'APPLIED',
    });
    await expect(svc.approve(req(), 'r-1', {} as never, NOW)).resolves.toEqual({
      id: 'r-1',
      status: 'APPLIED',
    });
    expect(prisma.$transaction).toHaveBeenCalled();
    expect(applyRotationInTx).toHaveBeenCalledWith(
      'tx',
      { userId: 'u-1', tenantId: 't-1', sessionId: 's-1' },
      'r-1',
      NOW,
    );
  });

  it('approve denies without capability and uses the default clock', async () => {
    const { svc } = setup();
    (holdsSecurityKeysCapability as jest.Mock).mockReturnValue(false);
    await expect(svc.approve(req(), 'r-1', {} as never)).rejects.toMatchObject({
      code: ErrorCode.SECURITY_CAPABILITY_DENIED,
    });
    await expect(svc.request(req(), dto)).rejects.toMatchObject({
      code: ErrorCode.SECURITY_CAPABILITY_DENIED,
    });
  });
});
