import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  mfaSessionProofAt,
  recordMfaSessionProof,
} from './mfa-session-proof.helper';

describe('MFA session proof', () => {
  const factor = {
    factorId: 'factor-proof-tag',
    factorVersion: 4,
    verifiedAt: new Date('2026-08-01T00:00:00.000Z'),
  };
  const prisma = {
    user_sessions: {
      findFirst: jest.fn(),
      update: jest.fn(),
      create: jest.fn(),
    },
  } as unknown as PrismaService;

  beforeEach(() => jest.clearAllMocks());

  it('creates a tracked row when a direct client had no session row', async () => {
    (prisma.user_sessions.findFirst as jest.Mock).mockResolvedValue(null);

    await recordMfaSessionProof(
      prisma,
      'user-1',
      {
        sub: 'user-1',
        tenant_id: 'tenant-1',
        sessionId: 'session-1',
        exp: 1_900_000_000,
      },
      factor,
    );

    expect(prisma.user_sessions.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        user_id: 'user-1',
        tenant_id: 'tenant-1',
        session_token: 'session-1',
        expires_at: new Date(1_900_000_000 * 1000),
        is_active: true,
        device_info: expect.objectContaining({
          mfa_verified_at: expect.any(String),
          mfa_factor_id: 'factor-proof-tag',
          mfa_factor_version: 4,
        }),
      }),
    });
  });

  it('preserves existing device metadata when recording proof', async () => {
    (prisma.user_sessions.findFirst as jest.Mock).mockResolvedValue({
      id: 'row-1',
      device_info: { platform: 'android' },
    });

    await recordMfaSessionProof(
      prisma,
      'user-1',
      {
        sub: 'user-1',
        tenant_id: 'tenant-1',
        sessionId: 'session-1',
      },
      factor,
    );

    expect(prisma.user_sessions.update).toHaveBeenCalledWith({
      where: { id: 'row-1', user_id: 'user-1', tenant_id: 'tenant-1' },
      data: expect.objectContaining({
        device_info: {
          platform: 'android',
          mfa_verified_at: expect.any(String),
          mfa_factor_id: 'factor-proof-tag',
          mfa_factor_version: 4,
        },
      }),
    });
  });

  it('does not hide and recreate a revoked session while recording proof', async () => {
    (prisma.user_sessions.findFirst as jest.Mock).mockImplementation(
      ({ where }: { where: { is_active?: boolean } }) =>
        Promise.resolve(
          where.is_active
            ? null
            : {
                id: 'revoked-row',
                device_info: {},
                is_active: false,
                ended_at: new Date(),
              },
        ),
    );

    await expect(
      recordMfaSessionProof(
        prisma,
        'user-1',
        {
          sub: 'user-1',
          tenant_id: 'tenant-1',
          sessionId: 'session-1',
        },
        factor,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.user_sessions.update).not.toHaveBeenCalled();
    expect(prisma.user_sessions.create).not.toHaveBeenCalled();
  });

  it('rejects a proof without an exact self session identity', async () => {
    await expect(
      recordMfaSessionProof(
        prisma,
        'user-1',
        { sub: 'other-user', sessionId: 'session-1' },
        factor,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      recordMfaSessionProof(prisma, 'user-1', { sub: 'user-1' }, factor),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.user_sessions.create).not.toHaveBeenCalled();
  });

  it('accepts only a valid timestamp marker', () => {
    expect(
      mfaSessionProofAt({
        mfa_verified_at: '2026-07-31T10:00:00.000Z',
        mfa_factor_id: 'factor-proof-tag',
        mfa_factor_version: 4,
      }),
    ).toEqual(new Date('2026-07-31T10:00:00.000Z'));
    expect(mfaSessionProofAt({ mfa_verified_at: 'not-a-date' })).toBeNull();
    expect(
      mfaSessionProofAt({ mfa_verified_at: '2026-07-31T10:00:00.000Z' }),
    ).toBeNull();
    expect(mfaSessionProofAt(null)).toBeNull();
  });
});
