import { PrismaService } from '../prisma/prisma.service';
import { EncryptionService } from '../common/encryption.service';
import {
  loadMfaChallengeFactor,
  markExpectedMfaFactorVerified,
} from './security-mfa-factor-version.helper';
import { deriveAppliedMfaFactorVersion } from '../auth/user-mfa-version-fallback.helper';
import { atTimestampVersion } from '../common/timestamp-version';

describe('MFA factor applied-schema compatibility', () => {
  const encrypted = 'ciphertext-tagged-r124';
  const verifiedAt = new Date('2026-08-24T10:00:00.000Z');
  const updatedAt = new Date('2026-08-24T09:59:00.000Z');
  const encryption = {
    decrypt: jest.fn().mockReturnValue('plaintext-tagged-r124'),
  } as unknown as EncryptionService;

  beforeEach(() => jest.clearAllMocks());

  it('loads once through applied columns and derives a rotation-sensitive version', async () => {
    const findFirst = jest.fn().mockResolvedValue({
      id: 'factor-live',
      secret_encrypted: encrypted,
      verified_at: verifiedAt,
      updated_at: updatedAt,
    });
    const prisma = { user_mfa: { findFirst } } as unknown as PrismaService;

    await expect(
      loadMfaChallengeFactor(prisma, encryption, 'user-live'),
    ).resolves.toEqual({
      id: 'factor-live',
      version: deriveAppliedMfaFactorVersion(
        'factor-live',
        encrypted,
        updatedAt,
      ),
      secret: 'plaintext-tagged-r124',
      secretEncrypted: encrypted,
      verifiedAt,
      updatedAt,
    });
    expect(findFirst).toHaveBeenCalledTimes(1);
    expect(findFirst).toHaveBeenCalledWith({
      where: { user_id: 'user-live', is_enabled: true },
      select: {
        id: true,
        secret_encrypted: true,
        verified_at: true,
        updated_at: true,
      },
    });
    expect(findFirst.mock.calls[0][0].select).not.toHaveProperty('version');
  });

  it('changes the compatibility generation when factor material rotates', () => {
    const before = deriveAppliedMfaFactorVersion(
      'factor-live',
      encrypted,
      updatedAt,
    );
    expect(
      deriveAppliedMfaFactorVersion(
        'factor-live',
        `${encrypted}-rotated`,
        updatedAt,
      ),
    ).not.toBe(before);
    expect(
      deriveAppliedMfaFactorVersion(
        'factor-live',
        encrypted,
        new Date(updatedAt.getTime() + 1),
      ),
    ).not.toBe(before);
  });

  it('propagates a genuine read outage', async () => {
    const findFirst = jest.fn().mockRejectedValue(new Error('connection lost'));
    const prisma = { user_mfa: { findFirst } } as unknown as PrismaService;
    await expect(
      loadMfaChallengeFactor(prisma, encryption, 'user-1'),
    ).rejects.toThrow('connection lost');
    expect(findFirst).toHaveBeenCalledTimes(1);
  });

  it('claims verification through applied identity columns only', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });
    const prisma = { user_mfa: { updateMany } } as unknown as PrismaService;
    const expected = {
      id: 'factor-live',
      version: deriveAppliedMfaFactorVersion(
        'factor-live',
        encrypted,
        updatedAt,
      ),
      secret: 'plain',
      secretEncrypted: encrypted,
      verifiedAt: null,
      updatedAt,
    };

    await expect(
      markExpectedMfaFactorVerified(prisma, 'user-live', expected),
    ).resolves.toMatchObject({ factorId: 'factor-live' });
    expect(updateMany).toHaveBeenCalledTimes(1);
    expect(updateMany.mock.calls[0][0].where).toEqual({
      id: 'factor-live',
      user_id: 'user-live',
      is_enabled: true,
      secret_encrypted: encrypted,
      verified_at: null,
      updated_at: atTimestampVersion(updatedAt),
    });
    expect(updateMany.mock.calls[0][0].where).not.toHaveProperty('version');
    expect(updateMany.mock.calls[0][0].data).not.toHaveProperty('version');
  });

  it('rejects a stale derived version before writing', async () => {
    const updateMany = jest.fn();
    const prisma = { user_mfa: { updateMany } } as unknown as PrismaService;
    await expect(
      markExpectedMfaFactorVerified(prisma, 'user-live', {
        id: 'factor-live',
        version: 4,
        secret: 'plain',
        secretEncrypted: encrypted,
        verifiedAt: null,
        updatedAt,
      }),
    ).resolves.toBeNull();
    expect(updateMany).not.toHaveBeenCalled();
  });

  it('does not mint a proof when the applied-column CAS loses', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 0 });
    const prisma = { user_mfa: { updateMany } } as unknown as PrismaService;
    await expect(
      markExpectedMfaFactorVerified(prisma, 'user-live', {
        id: 'factor-live',
        version: deriveAppliedMfaFactorVersion(
          'factor-live',
          encrypted,
          updatedAt,
        ),
        secret: 'plain',
        secretEncrypted: encrypted,
        verifiedAt: null,
        updatedAt,
      }),
    ).resolves.toBeNull();
  });
});
