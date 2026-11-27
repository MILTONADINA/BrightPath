import { UnauthorizedException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { mapPayrollUniqueViolation } from './payroll-errors';
import { PayrollPayeeVault } from './payroll-payee-vault';
import {
  PayrollStepUpGuard,
  PrismaPayrollStepUpReader,
} from './payroll-step-up';
import { findRecentSessionReauthProof } from '../../auth/session-reauth-proof.helper';

jest.mock('../../auth/session-reauth-proof.helper', () => ({
  findRecentSessionReauthProof: jest.fn(),
}));

const p2002 = (target: unknown) =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'x',
    meta: { target },
  });

describe('mapPayrollUniqueViolation', () => {
  it.each([
    [['organization_id', 'period'], 'PAYROLL.RUN.PERIOD_EXISTS'],
    [['rule_set_id', 'version'], 'PAYROLL.RULE_SET.VERSION_CONFLICT'],
    [['run_id', 'revision'], 'PAYROLL.RUN.CONCURRENT_UPDATE'],
    [['intent_id'], 'PAYROLL.INTENT.CONFLICT'],
    [undefined, 'PAYROLL.INTENT.CONFLICT'],
  ])('maps target %p to its registered conflict', (target, code) => {
    const out = mapPayrollUniqueViolation(p2002(target)) as { code: string };
    expect(out.code).toBe(code);
  });

  it('passes through anything that is not a unique violation', () => {
    const other = new Prisma.PrismaClientKnownRequestError('x', {
      code: 'P2025',
      clientVersion: 'x',
    });
    expect(mapPayrollUniqueViolation(other)).toBe(other);
    const plain = new Error('boom');
    expect(mapPayrollUniqueViolation(plain)).toBe(plain);
  });
});

describe('PayrollPayeeVault', () => {
  const encryption = {
    encrypt: jest.fn((v: string) => `E(${v})`),
    decrypt: jest.fn((v: string) => v.slice(2, -1)),
  };
  const vault = new PayrollPayeeVault(encryption as never);

  it('seals with a version prefix and opens the sealed value', () => {
    const sealed = vault.seal('ACC-1');
    expect(sealed).toBe('enc:v1:E(ACC-1)');
    expect(vault.open(sealed)).toBe('ACC-1');
  });

  it('refuses an unsealed value at rest without decrypting', () => {
    encryption.decrypt.mockClear();
    expect(() => vault.open('ACC-1')).toThrow(
      'payroll payee data is not sealed',
    );
    expect(encryption.decrypt).not.toHaveBeenCalled();
  });
});

describe('PrismaPayrollStepUpReader', () => {
  const scope = { tenantId: 't', userId: 'u', sessionId: 's' };
  const finder = findRecentSessionReauthProof as jest.Mock;

  it('returns the ISO time of the session re-auth proof', async () => {
    finder.mockResolvedValue({
      authenticated_at: new Date('2026-11-18T10:00:00Z'),
    });
    const prisma = {};
    await expect(
      new PrismaPayrollStepUpReader(prisma as never).latestReauthAt(scope),
    ).resolves.toBe('2026-11-18T10:00:00.000Z');
    expect(finder).toHaveBeenCalledWith(prisma, scope);
  });

  it('returns null when there is no proof', async () => {
    finder.mockResolvedValue(null);
    await expect(
      new PrismaPayrollStepUpReader({} as never).latestReauthAt(scope),
    ).resolves.toBeNull();
  });
});

describe('PayrollStepUpGuard identity', () => {
  it('refuses a request without tenant, subject or session before reading proof', async () => {
    const reader = { latestReauthAt: jest.fn() };
    const ctx = {
      switchToHttp: () => ({
        getRequest: () => ({ user: { tenant_id: 't', sub: 'u' } }),
      }),
    };
    await expect(
      new PayrollStepUpGuard(reader).canActivate(ctx as never),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(reader.latestReauthAt).not.toHaveBeenCalled();
  });
});
