import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { SecurityMfaService } from './security-mfa.service';
import { PrismaService } from '../prisma/prisma.service';
import { EncryptionService } from '../common/encryption.service';
import { deriveAppliedMfaFactorVersion } from '../auth/user-mfa-version-fallback.helper';
import { atTimestampVersion } from '../common/timestamp-version';

/**
 * Focused coverage for the by-id MFA-method operations added for the portal's
 * security console (verify/remove a specific user_mfa row). The tenant-isolation
 * path is the important bit: user_mfa has no tenant_id, so the method's owner
 * must resolve into the caller's tenant.
 */
describe('SecurityMfaService (methods by id)', () => {
  let service: SecurityMfaService;

  const mockPrisma = {
    profiles: { findUnique: jest.fn(), findFirst: jest.fn() },
    user_mfa: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
    },
    // Feature 42 FR-010 / US-42.4: removing or disabling a factor ends the
    // owner's elevations and sessions in the same transaction.
    session_elevations: { updateMany: jest.fn() },
    user_sessions: { updateMany: jest.fn(), create: jest.fn() },
    $executeRaw: jest.fn(),
    $transaction: jest.fn(),
  };
  const mockEncryption = { encrypt: jest.fn(), decrypt: jest.fn() };

  beforeEach(async () => {
    mockPrisma.$transaction.mockImplementation(
      (fn: (tx: typeof mockPrisma) => Promise<unknown>) => fn(mockPrisma),
    );
    mockPrisma.session_elevations.updateMany.mockResolvedValue({ count: 0 });
    mockPrisma.user_sessions.updateMany.mockResolvedValue({ count: 0 });
    mockPrisma.user_sessions.create.mockResolvedValue({});
    mockPrisma.$executeRaw.mockResolvedValue(1);
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SecurityMfaService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: EncryptionService, useValue: mockEncryption },
      ],
    }).compile();
    service = module.get(SecurityMfaService);
  });

  afterEach(() => jest.clearAllMocks());

  const arrangeFound = () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
    mockPrisma.user_mfa.findUnique.mockResolvedValue({
      id: 'mfa-1',
      user_id: 'owner-1',
    });
    mockPrisma.profiles.findFirst.mockResolvedValue({ id: 'owner-1' });
  };

  describe('verifyMfaMethodById', () => {
    it('marks the row verified when owner is in the caller tenant', async () => {
      arrangeFound();
      mockPrisma.user_mfa.update.mockResolvedValue({});
      const out = await service.verifyMfaMethodById('caller-1', 'mfa-1');
      expect(out).toEqual({ success: true });
      const arg = mockPrisma.user_mfa.update.mock.calls[0][0];
      expect(arg.where).toEqual({ id: 'mfa-1' });
      expect(arg.data.is_enabled).toBe(true);
      expect(arg.data.verified_at).toBeInstanceOf(Date);
    });

    it('forbids when caller has no tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
      await expect(
        service.verifyMfaMethodById('caller-1', 'mfa-1'),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('404s when the method belongs to another tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrisma.user_mfa.findUnique.mockResolvedValue({
        id: 'mfa-1',
        user_id: 'owner-x',
      });
      mockPrisma.profiles.findFirst.mockResolvedValue(null);
      await expect(
        service.verifyMfaMethodById('caller-1', 'mfa-1'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('404s when the method does not exist', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrisma.user_mfa.findUnique.mockResolvedValue(null);
      await expect(
        service.verifyMfaMethodById('caller-1', 'mfa-1'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('removeMfaMethodById', () => {
    it('deletes the row after the tenant check', async () => {
      arrangeFound();
      mockPrisma.user_mfa.delete.mockResolvedValue({});
      const out = await service.removeMfaMethodById('caller-1', 'mfa-1');
      expect(out).toEqual({ success: true });
      expect(mockPrisma.user_mfa.delete).toHaveBeenCalledWith({
        where: { id: 'mfa-1' },
      });
      // FR-010: the OWNER's elevations end in the same transaction.
      expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
      expect(mockPrisma.session_elevations.updateMany).toHaveBeenCalledWith({
        where: { tenant_id: 'tenant-1', user_id: 'owner-1', revoked_at: null },
        data: { revoked_at: expect.any(Date) },
      });
    });

    it('does not delete when isolation check fails', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrisma.user_mfa.findUnique.mockResolvedValue({
        id: 'mfa-1',
        user_id: 'owner-x',
      });
      mockPrisma.profiles.findFirst.mockResolvedValue(null);
      await expect(
        service.removeMfaMethodById('caller-1', 'mfa-1'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(mockPrisma.user_mfa.delete).not.toHaveBeenCalled();
      expect(mockPrisma.session_elevations.updateMany).not.toHaveBeenCalled();
    });
  });

  describe('findMfaInTenant guard — empty callerId (branch)', () => {
    it('forbids when callerId is empty before any db read', async () => {
      await expect(
        service.verifyMfaMethodById('', 'mfa-1'),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrisma.profiles.findUnique).not.toHaveBeenCalled();
    });
  });

  describe('getMFAStatus', () => {
    it('reports enabled-but-unverified when verified_at is unset', async () => {
      (mockPrisma.user_mfa as any).findFirst = jest
        .fn()
        .mockResolvedValue({ method: 'totp', is_enabled: true });
      const out = await service.getMFAStatus('user-1');
      expect(out).toEqual({ enabled: true, method: 'totp', verified: false });
    });

    it('reports verified once verified_at is stamped', async () => {
      (mockPrisma.user_mfa as any).findFirst = jest.fn().mockResolvedValue({
        method: 'totp',
        is_enabled: true,
        verified_at: new Date(),
      });
      const out = await service.getMFAStatus('user-1');
      expect(out).toEqual({ enabled: true, method: 'totp', verified: true });
    });

    it('reports disabled with undefined method when no row exists', async () => {
      (mockPrisma.user_mfa as any).findFirst = jest
        .fn()
        .mockResolvedValue(null);
      const out = await service.getMFAStatus('user-1');
      expect(out).toEqual({
        enabled: false,
        method: undefined,
        verified: false,
      });
    });
  });

  describe('enrollment lifecycle', () => {
    it('clears stale verification when rotating an existing MFA secret', async () => {
      mockEncryption.encrypt.mockReturnValue('encrypted-new-secret');
      const updatedAt = new Date('2026-08-24T10:00:00.000Z');
      const verifiedAt = new Date('2026-08-24T09:30:00.123Z');
      mockPrisma.user_mfa.findFirst.mockResolvedValue({
        id: 'mfa-1',
        user_id: 'user-1',
        method: 'totp',
        is_enabled: true,
        secret_encrypted: 'encrypted-old-secret',
        verified_at: verifiedAt,
        created_at: new Date(),
        updated_at: updatedAt,
        version: 3,
      });
      mockPrisma.user_mfa.updateMany.mockResolvedValue({ count: 1 });

      await service.enableMFA('user-1', 'totp', 'new-secret');

      expect(mockPrisma.user_mfa.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'mfa-1',
          user_id: 'user-1',
          method: 'totp',
          is_enabled: true,
          secret_encrypted: 'encrypted-old-secret',
          verified_at: atTimestampVersion(verifiedAt),
          updated_at: atTimestampVersion(updatedAt),
        },
        data: {
          is_enabled: true,
          secret_encrypted: 'encrypted-new-secret',
          verified_at: null,
          updated_at: expect.any(Date),
        },
      });
      expect(
        mockPrisma.user_mfa.findFirst.mock.calls[0][0].select,
      ).not.toHaveProperty('version');
    });

    it('rotates with one applied-column read and CAS', async () => {
      const updatedAt = new Date('2026-08-24T10:00:00.000Z');
      mockEncryption.encrypt.mockReturnValue('encrypted-new-secret');
      mockPrisma.user_mfa.findFirst.mockResolvedValueOnce({
        id: 'mfa-1',
        user_id: 'user-1',
        method: 'totp',
        is_enabled: true,
        secret_encrypted: 'encrypted-old-secret',
        verified_at: new Date(),
        created_at: new Date(),
        updated_at: updatedAt,
      });
      mockPrisma.user_mfa.updateMany.mockResolvedValue({ count: 1 });

      await service.enableMFA('user-1', 'totp', 'new-secret');

      expect(mockPrisma.user_mfa.findFirst).toHaveBeenCalledTimes(1);
      const claim = mockPrisma.user_mfa.updateMany.mock.calls[0][0];
      expect(claim.where).toMatchObject({
        id: 'mfa-1',
        secret_encrypted: 'encrypted-old-secret',
        updated_at: atTimestampVersion(updatedAt),
      });
      expect(claim.where).not.toHaveProperty('version');
      expect(claim.data).not.toHaveProperty('version');
    });

    it('clears verification when disabling MFA', async () => {
      mockPrisma.user_mfa.updateMany.mockResolvedValue({ count: 1 });

      await service.disableMFA('user-1');

      expect(mockPrisma.user_mfa.updateMany).toHaveBeenCalledWith({
        where: { user_id: 'user-1' },
        data: {
          is_enabled: false,
          verified_at: null,
          updated_at: expect.any(Date),
        },
      });
    });

    it('propagates a genuine disable write outage without retrying', async () => {
      mockPrisma.user_mfa.updateMany.mockRejectedValueOnce(
        new Error('connection unavailable'),
      );
      await expect(service.disableMFA('user-1')).rejects.toThrow(
        'connection unavailable',
      );
      expect(mockPrisma.user_mfa.updateMany).toHaveBeenCalledTimes(1);
    });
  });

  describe('markVerified', () => {
    it('stamps verified_at on the active enrollment', async () => {
      (mockPrisma.user_mfa as any).updateMany = jest
        .fn()
        .mockResolvedValue({ count: 1 });
      const expected = {
        id: 'factor-tagged',
        version: deriveAppliedMfaFactorVersion(
          'factor-tagged',
          'cipher-tagged',
          new Date('2026-08-24T10:00:00.000Z'),
        ),
        secret: 'plain-tagged',
        secretEncrypted: 'cipher-tagged',
        verifiedAt: null,
        updatedAt: new Date('2026-08-24T10:00:00.000Z'),
      };
      const out = await service.markVerified('user-1', expected);
      const arg = (mockPrisma.user_mfa as any).updateMany.mock.calls[0][0];
      expect(arg.where).toEqual({
        id: 'factor-tagged',
        user_id: 'user-1',
        is_enabled: true,
        secret_encrypted: 'cipher-tagged',
        verified_at: null,
        updated_at: atTimestampVersion(expected.updatedAt),
      });
      expect(arg.data.verified_at).toBeInstanceOf(Date);
      expect(out).toMatchObject({
        factorId: 'factor-tagged',
      });
      expect(out?.factorVersion).toEqual(expect.any(Number));
    });

    it('returns no proof when the expected factor version lost the CAS', async () => {
      mockPrisma.user_mfa.updateMany.mockResolvedValue({ count: 0 });
      const expected = {
        id: 'old-factor',
        version: deriveAppliedMfaFactorVersion(
          'old-factor',
          'old-cipher',
          null,
        ),
        secret: 'old-secret',
        secretEncrypted: 'old-cipher',
        verifiedAt: null,
        updatedAt: null,
      };

      await expect(
        service.markVerified('user-1', expected),
      ).resolves.toBeNull();
      expect(mockPrisma.user_mfa.updateMany).toHaveBeenCalledWith({
        where: expect.objectContaining({
          id: 'old-factor',
          user_id: 'user-1',
          secret_encrypted: 'old-cipher',
        }),
        data: expect.any(Object),
      });
    });
  });

  describe('getMFASecret', () => {
    it('returns null when no enabled secret is stored', async () => {
      (mockPrisma.user_mfa as any).findFirst = jest
        .fn()
        .mockResolvedValue(null);
      await expect(service.getMFASecret('user-1')).resolves.toBeNull();
    });

    it('returns the decrypted secret when decryption succeeds', async () => {
      (mockPrisma.user_mfa as any).findFirst = jest.fn().mockResolvedValue({
        id: 'factor-1',
        secret_encrypted: 'cipher',
        verified_at: null,
        updated_at: null,
      });
      mockEncryption.decrypt.mockReturnValue('plain-secret');
      await expect(service.getMFASecret('user-1')).resolves.toBe(
        'plain-secret',
      );
      expect(mockEncryption.decrypt).toHaveBeenCalledWith('cipher');
    });

    it('FR-004 fails closed with DECRYPTION_FAILED instead of returning stored bytes when decryption throws', async () => {
      delete process.env.ENCRYPTION_LEGACY_PLAINTEXT_UNTIL;
      (mockPrisma.user_mfa as any).findFirst = jest.fn().mockResolvedValue({
        id: 'factor-1',
        secret_encrypted: 'legacy-plaintext',
        verified_at: null,
        updated_at: null,
      });
      mockEncryption.decrypt.mockImplementation(() => {
        throw new Error('not ciphertext');
      });
      await expect(service.getMFASecret('user-1')).rejects.toMatchObject({
        code: 'SECURITY.DECRYPTION.FAILED',
      });
    });
  });
});
