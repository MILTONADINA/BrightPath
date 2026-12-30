import { Prisma } from '@prisma/client';
import { ConflictException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import { checkScopedConsent } from './consent-scope-check.helper';
import { ConsentScopeService } from './consent-scope.service';

jest.mock('./consent-scope-check.helper', () => ({
  CONSENT_GRANT_SELECT: { id: true },
  grantScopeWhere: jest.fn().mockReturnValue({ tenant_id: 'tenant-1' }),
  checkScopedConsent: jest.fn(),
}));
jest.mock('./consent-purpose-registry', () => ({
  CONSENT_PURPOSE_REGISTRY: Symbol('registry'),
  noticeInForce: jest.fn().mockReturnValue({ fields: ['name'] }),
  requirementForOperation: jest.fn().mockReturnValue({ purpose: 'care' }),
}));
jest.mock('./consent-scope-grant.helper', () => ({
  assertCandidateValid: jest.fn(),
  assertFieldsInPurpose: jest.fn(),
  grantView: jest.fn((row) => row),
  lockGrantKey: jest.fn(),
  sameGrantRequest: jest.fn().mockReturnValue(false),
}));

const actor = {
  tenantId: 'tenant-1',
  userId: 'user-1',
  organizationId: 'org-1',
} as never;

function dup() {
  return new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'test',
  });
}

describe('consent scope leftover branches', () => {
  it('fails closed when the consent store throws', async () => {
    (checkScopedConsent as jest.Mock).mockRejectedValue(new Error('down'));
    const service = new ConsentScopeService(
      {} as never,
      [] as never,
      {} as never,
    );
    await expect(
      service.check(actor, {
        operation: 'share',
        subject_kind: 'student',
        subject_ref: 'stu-1',
      } as never),
    ).rejects.toMatchObject({ code: ErrorCode.CONSENT_STORE_UNAVAILABLE });
  });

  it('rethrows a unique race when no prior grant is stored', async () => {
    const error = dup();
    const prisma = {
      $transaction: jest.fn().mockRejectedValue(error),
      consent_scope_grants: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    const service = new ConsentScopeService(
      prisma as never,
      [] as never,
      {} as never,
    );
    await expect(
      service.grant(actor, {
        purpose: 'care',
        audience: 'school',
        fields: ['name'],
        intent_id: 'idem-test-1',
        subject_kind: 'student',
        subject_ref: 'stu-1',
        authority: 'guardian',
        notice_version: 'n1',
      } as never),
    ).rejects.toBe(error);
  });

  it('conflicts when the stored grant is a different request', async () => {
    const prisma = {
      $transaction: jest.fn().mockRejectedValue(dup()),
      consent_scope_grants: {
        findFirst: jest.fn().mockResolvedValue({ id: 'grant-1' }),
      },
    };
    const service = new ConsentScopeService(
      prisma as never,
      [] as never,
      {} as never,
    );
    await expect(
      service.grant(actor, {
        purpose: 'care',
        audience: 'school',
        fields: ['name'],
        intent_id: 'idem-test-1',
        subject_kind: 'student',
        subject_ref: 'stu-1',
        authority: 'guardian',
        notice_version: 'n1',
      } as never),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
