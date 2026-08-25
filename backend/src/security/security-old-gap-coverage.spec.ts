import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { LoginAttemptsQueryDto } from './dto/security-extras.dto';
import { ListApiKeysDto } from './dto/security-onprem.dto';
import {
  createOrRotateMfaEnrollment,
  disableMfaEnrollments,
} from './security-mfa-applied-schema-write.helper';
import {
  assertGatePassInScope,
  listGatePassesInScope,
} from './security-gate-pass-scope.helper';
import {
  assertUserInTenant,
  tenantForTargetUser,
  tenantOf,
} from './security-user-tenant.helper';
import { SecurityService } from './security.service';

const enrollment = {
  id: 'factor-a',
  user_id: 'user-a',
  method: 'totp',
  is_enabled: true,
  secret_encrypted: 'old-secret',
  verified_at: new Date('2026-08-24T00:00:00Z'),
  created_at: new Date('2026-08-23T00:00:00Z'),
  updated_at: new Date('2026-08-24T00:00:00Z'),
};

describe('security helper old-gap contracts', () => {
  it('rejects a stale compare-and-set MFA rotation', async () => {
    const prisma = {
      user_mfa: {
        findFirst: jest.fn().mockResolvedValue(enrollment),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
    };

    await expect(
      createOrRotateMfaEnrollment(
        prisma as never,
        'user-a',
        'totp',
        'new-secret',
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('preserves a non-unique first-enrollment storage failure', async () => {
    const failure = Object.assign(new Error('storage unavailable'), {
      code: 'P9999',
    });
    const prisma = {
      user_mfa: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockRejectedValue(failure),
      },
    };

    await expect(
      createOrRotateMfaEnrollment(prisma as never, 'user-a', 'totp', 'secret'),
    ).rejects.toBe(failure);
  });

  it('preserves a unique-race error when the winning factor cannot be reloaded', async () => {
    const failure = Object.assign(new Error('unique race'), { code: 'P2002' });
    const prisma = {
      user_mfa: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce(null),
        create: jest.fn().mockRejectedValue(failure),
      },
    };

    await expect(
      createOrRotateMfaEnrollment(prisma as never, 'user-a', 'totp', 'secret'),
    ).rejects.toBe(failure);
  });

  it('reloads and rotates the winner after a unique first-enrollment race', async () => {
    const failure = Object.assign(new Error('unique race'), { code: 'P2002' });
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });
    const prisma = {
      user_mfa: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce(enrollment),
        create: jest.fn().mockRejectedValue(failure),
        updateMany,
      },
    };

    await expect(
      createOrRotateMfaEnrollment(
        prisma as never,
        'user-a',
        'totp',
        'new-secret',
      ),
    ).resolves.toEqual(
      expect.objectContaining({
        id: 'factor-a',
        secret_encrypted: 'new-secret',
        verified_at: null,
      }),
    );
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: 'factor-a', user_id: 'user-a' }),
        data: expect.objectContaining({ secret_encrypted: 'new-secret' }),
      }),
    );
  });

  it('disables every factor for exactly one user', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 2 });

    await expect(
      disableMfaEnrollments({ user_mfa: { updateMany } } as never, 'user-a'),
    ).resolves.toEqual({ count: 2 });
    expect(updateMany).toHaveBeenCalledWith({
      where: { user_id: 'user-a' },
      data: {
        is_enabled: false,
        verified_at: null,
        updated_at: expect.any(Date),
      },
    });
  });

  it('handles absent caller identity and exact tenant membership checks', async () => {
    await expect(tenantOf({} as never, '')).resolves.toBeNull();

    const findFirst = jest
      .fn()
      .mockResolvedValueOnce({ id: 'user-a' })
      .mockResolvedValueOnce(null);
    const prisma = { profiles: { findFirst } };
    await expect(
      assertUserInTenant(prisma as never, 'tenant-a', 'user-a'),
    ).resolves.toBeUndefined();
    await expect(
      assertUserInTenant(prisma as never, 'tenant-a', 'foreign-user'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(findFirst).toHaveBeenNthCalledWith(2, {
      where: { id: 'foreign-user', tenant_id: 'tenant-a' },
      select: { id: true },
    });
  });

  it('rejects an administrative target when caller tenant context is absent', async () => {
    const prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue(null) },
    };

    await expect(
      tenantForTargetUser(prisma as never, 'caller-a', 'target-a', {
        tenantWide: true,
        organizationIds: [],
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('returns no gate passes without an authorizing organization scope', async () => {
    const queryRaw = jest.fn();

    await expect(
      listGatePassesInScope(
        { $queryRaw: queryRaw } as never,
        'tenant-a',
        undefined,
      ),
    ).resolves.toEqual([]);
    await expect(
      listGatePassesInScope({ $queryRaw: queryRaw } as never, 'tenant-a', {
        tenantWide: false,
        organizationIds: [],
      }),
    ).resolves.toEqual([]);
    expect(queryRaw).not.toHaveBeenCalled();
  });

  it('rejects a gate pass whose student and staff resolve to different schools', async () => {
    const prisma = {
      $queryRaw: jest.fn().mockResolvedValue([
        {
          id: 'pass-a',
          student_organization_id: 'school-a',
          staff_organization_id: 'school-b',
        },
      ]),
    };

    await expect(
      assertGatePassInScope(prisma as never, 'tenant-a', 'pass-a', {
        tenantWide: false,
        organizationIds: ['school-a'],
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('transforms and validates security query limits at the HTTP boundary', () => {
    const attempts = plainToInstance(LoginAttemptsQueryDto, { limit: '20' });
    const apiKeys = plainToInstance(ListApiKeysDto, { limit: '50' });

    expect(attempts.limit).toBe(20);
    expect(apiKeys.limit).toBe(50);
    expect(validateSync(attempts)).toHaveLength(0);
    expect(validateSync(apiKeys)).toHaveLength(0);
  });

  it('delegates token termination and MFA method mutations without dropping identifiers', () => {
    const sessions = {
      executeTerminateAllOtherSessionsByToken: jest
        .fn()
        .mockReturnValue('terminated'),
    };
    const mfa = {
      verifyMfaMethodById: jest.fn().mockReturnValue('verified'),
      removeMfaMethodById: jest.fn().mockReturnValue('removed'),
    };
    const service = new SecurityService(
      sessions as never,
      mfa as never,
      {} as never,
    );

    expect(
      service.executeTerminateAllOtherSessionsByToken('user-a', 'token-a'),
    ).toBe('terminated');
    expect(service.verifyMfaMethodById('caller-a', 'factor-a')).toBe(
      'verified',
    );
    expect(service.removeMfaMethodById('caller-a', 'factor-a')).toBe('removed');
    expect(
      sessions.executeTerminateAllOtherSessionsByToken,
    ).toHaveBeenCalledWith('user-a', 'token-a');
    expect(mfa.verifyMfaMethodById).toHaveBeenCalledWith(
      'caller-a',
      'factor-a',
    );
    expect(mfa.removeMfaMethodById).toHaveBeenCalledWith(
      'caller-a',
      'factor-a',
    );
  });
});
