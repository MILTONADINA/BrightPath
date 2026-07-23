import { Test, TestingModule } from '@nestjs/testing';
import { InternalServerErrorException } from '@nestjs/common';
import { ConsentsService } from './consents.service';
import { PrismaService } from '../prisma/prisma.service';

describe('ConsentsService', () => {
  let service: ConsentsService;

  const mockPrisma: Record<string, jest.Mock> = {
    $queryRaw: jest.fn(),
    $executeRaw: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ConsentsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<ConsentsService>(ConsentsService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // =========================================================================
  // checkConsent
  // =========================================================================

  describe('checkConsent', () => {
    it('returns opted_in true when a consent record exists', async () => {
      mockPrisma.$queryRaw = jest
        .fn()
        .mockResolvedValueOnce([{ id: 'consent-1' }]);

      const result = await service.checkConsent('user-1', 'analytics');

      expect(result).toEqual({ opted_in: true });
    });

    it('returns opted_in false when no consent record exists', async () => {
      mockPrisma.$queryRaw = jest.fn().mockResolvedValueOnce([]);

      const result = await service.checkConsent('user-1', 'analytics');

      expect(result).toEqual({ opted_in: false });
    });

    it('returns opted_in false on database error', async () => {
      mockPrisma.$queryRaw = jest
        .fn()
        .mockRejectedValueOnce(new Error('DB down'));

      const result = await service.checkConsent('user-1', 'analytics');

      expect(result).toEqual({ opted_in: false });
    });

    it('returns opted_in false on non-Error throw', async () => {
      mockPrisma.$queryRaw = jest.fn().mockRejectedValueOnce('string error');

      const result = await service.checkConsent('user-1', 'analytics');

      expect(result).toEqual({ opted_in: false });
    });
  });

  // =========================================================================
  // grantConsent
  // =========================================================================

  describe('grantConsent', () => {
    it('grants consent successfully', async () => {
      mockPrisma.$executeRaw = jest.fn().mockResolvedValueOnce(1);

      const result = await service.grantConsent(
        'user-1',
        'tenant-1',
        'analytics',
        '2.0',
      );

      expect(result).toEqual({ success: true });
      expect(mockPrisma.$executeRaw).toHaveBeenCalled();
    });

    it('grants consent (no pre-existing active record) — checkConsent miss then INSERT', async () => {
      // checkConsent returns no rows -> proceed to INSERT.
      mockPrisma.$queryRaw = jest.fn().mockResolvedValueOnce([]);
      mockPrisma.$executeRaw = jest.fn().mockResolvedValueOnce(1);

      const result = await service.grantConsent(
        'user-1',
        'tenant-1',
        'analytics',
      );

      expect(result).toEqual({ success: true });
      expect(mockPrisma.$executeRaw).toHaveBeenCalledTimes(1);
    });

    // R72-15: data_processing_consents has NO @@unique, so a double-grant wrote a
    // SECOND active consent row, duplicating the GDPR ledger. A re-grant of an
    // ALREADY-ACTIVE consent must short-circuit to success WITHOUT a second INSERT.
    it('is idempotent: a re-grant of an active consent does NOT insert a duplicate row', async () => {
      // checkConsent finds an existing active consent row.
      mockPrisma.$queryRaw = jest
        .fn()
        .mockResolvedValueOnce([{ id: 'existing-consent' }]);
      mockPrisma.$executeRaw = jest.fn();

      const result = await service.grantConsent(
        'user-1',
        'tenant-1',
        'analytics',
      );

      expect(result).toEqual({ success: true });
      // No INSERT issued — the ledger is not duplicated.
      expect(mockPrisma.$executeRaw).not.toHaveBeenCalled();
    });

    it('defaults to version 1.0 when not provided', async () => {
      mockPrisma.$executeRaw = jest.fn().mockResolvedValueOnce(1);

      const result = await service.grantConsent(
        'user-1',
        'tenant-1',
        'marketing',
      );

      expect(result).toEqual({ success: true });
    });

    it('throws InternalServerErrorException on database error', async () => {
      mockPrisma.$executeRaw = jest
        .fn()
        .mockRejectedValueOnce(new Error('DB error'));

      await expect(
        service.grantConsent('user-1', 'tenant-1', 'analytics'),
      ).rejects.toThrow(InternalServerErrorException);
    });

    it('throws InternalServerErrorException on non-Error throw', async () => {
      mockPrisma.$executeRaw = jest.fn().mockRejectedValueOnce('string error');

      await expect(
        service.grantConsent('user-1', 'tenant-1', 'analytics', '1.0'),
      ).rejects.toThrow('Failed to grant consent');
    });
  });

  // =========================================================================
  // revokeConsent
  // =========================================================================

  describe('revokeConsent', () => {
    it('revokes consent successfully', async () => {
      mockPrisma.$executeRaw = jest.fn().mockResolvedValueOnce(1);

      const result = await service.revokeConsent('user-1', 'analytics');

      expect(result).toEqual({ success: true });
    });

    it('R76: inserts a revoked marker row when the user never granted (0-row update + tenantId)', async () => {
      // The consent-optout send blocks key on a revoked row EXISTING — a
      // revoke that updates 0 rows must leave a marker or the opt-out is
      // unenforceable under the legitimate-interest default.
      mockPrisma.$executeRaw = jest
        .fn()
        .mockResolvedValueOnce(0) // UPDATE hit no active row
        .mockResolvedValueOnce(1); // INSERT marker

      const result = await service.revokeConsent('user-1', 'sms', 'tenant-1');

      expect(result).toEqual({ success: true });
      expect(mockPrisma.$executeRaw).toHaveBeenCalledTimes(2);
      const insertSql = (mockPrisma.$executeRaw as jest.Mock).mock.calls[1][0]
        .join(' ')
        .replace(/\s+/g, ' ');
      expect(insertSql).toContain('INSERT INTO data_processing_consents');
      expect(insertSql).toContain('revoked_at');
    });

    it('R76: does NOT insert a marker without a tenantId (0-row update, legacy caller)', async () => {
      mockPrisma.$executeRaw = jest.fn().mockResolvedValueOnce(0);

      const result = await service.revokeConsent('user-1', 'sms');

      expect(result).toEqual({ success: true });
      expect(mockPrisma.$executeRaw).toHaveBeenCalledTimes(1);
    });

    it('throws InternalServerErrorException on database error', async () => {
      mockPrisma.$executeRaw = jest
        .fn()
        .mockRejectedValueOnce(new Error('DB error'));

      await expect(
        service.revokeConsent('user-1', 'analytics'),
      ).rejects.toThrow(InternalServerErrorException);
    });

    it('throws InternalServerErrorException on non-Error throw', async () => {
      mockPrisma.$executeRaw = jest.fn().mockRejectedValueOnce(42);

      await expect(
        service.revokeConsent('user-1', 'analytics'),
      ).rejects.toThrow('Failed to revoke consent');
    });
  });

  // =========================================================================
  // batchCheckConsents
  // =========================================================================

  describe('batchCheckConsents', () => {
    it('returns opt-in status for multiple users', async () => {
      mockPrisma.$queryRaw = jest
        .fn()
        .mockResolvedValueOnce([{ user_id: 'user-1' }, { user_id: 'user-3' }]);

      const result = await service.batchCheckConsents(
        ['user-1', 'user-2', 'user-3'],
        'analytics',
        'tenant-1',
      );

      expect(result).toEqual([
        { user_id: 'user-1', opted_in: true },
        { user_id: 'user-2', opted_in: false },
        { user_id: 'user-3', opted_in: true },
      ]);
    });

    it('scopes the query to the caller tenant_id', async () => {
      mockPrisma.$queryRaw = jest.fn().mockResolvedValueOnce([]);

      await service.batchCheckConsents(['user-1'], 'analytics', 'tenant-1');

      // Tagged-template raw query: args are (strings, ...values).
      // The tenant_id value must be interpolated so cross-tenant rows are
      // never disclosed.
      const callArgs = mockPrisma.$queryRaw.mock.calls[0];
      expect(callArgs).toContain('tenant-1');
      const sqlFragments = (callArgs[0] as string[]).join(' ');
      expect(sqlFragments).toContain('tenant_id');
    });

    it('returns all false on database error', async () => {
      mockPrisma.$queryRaw = jest
        .fn()
        .mockRejectedValueOnce(new Error('DB error'));

      const result = await service.batchCheckConsents(
        ['user-1', 'user-2'],
        'analytics',
        'tenant-1',
      );

      expect(result).toEqual([
        { user_id: 'user-1', opted_in: false },
        { user_id: 'user-2', opted_in: false },
      ]);
    });

    it('returns all false on non-Error throw', async () => {
      mockPrisma.$queryRaw = jest.fn().mockRejectedValueOnce({ code: 500 });

      const result = await service.batchCheckConsents(
        ['user-1', 'user-2'],
        'analytics',
        'tenant-1',
      );

      expect(result).toEqual([
        { user_id: 'user-1', opted_in: false },
        { user_id: 'user-2', opted_in: false },
      ]);
    });

    it('handles an empty user list', async () => {
      mockPrisma.$queryRaw = jest.fn().mockResolvedValueOnce([]);

      const result = await service.batchCheckConsents(
        [],
        'analytics',
        'tenant-1',
      );

      expect(result).toEqual([]);
    });
  });
});
