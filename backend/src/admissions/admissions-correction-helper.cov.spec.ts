import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  correctionReplayOrConflict,
  dependentOfferActive,
  isUniqueViolation,
  notFound,
  staleBase,
  toView,
} from './admissions-correction-helper';

const stored = {
  id: 'cor-1',
  application_id: 'app-1',
  correction_version: 2,
  base_version: 1,
  correction_kind: 'FACT',
  reason: 'typo',
  intent_id: 'idem-test-1',
  created_at: new Date('2026-02-01T00:00:00.000Z'),
  organization_id: 'org-1',
};

describe('admissions correction helper', () => {
  it('maps views and typed refusals', () => {
    expect(toView(stored)).toMatchObject({
      id: 'cor-1',
      correction_version: 2,
    });
    expect(notFound().code).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(staleBase().code).toBe(ErrorCode.ADMISSIONS_CORRECTION_STALE_BASE);
    expect(dependentOfferActive().code).toBe(
      ErrorCode.ADMISSIONS_CORRECTION_DEPENDENT_OFFER_ACTIVE,
    );
  });

  it('recognises only a Prisma unique violation', () => {
    const dup = new Prisma.PrismaClientKnownRequestError('dup', {
      code: 'P2002',
      clientVersion: 'test',
    });
    const other = new Prisma.PrismaClientKnownRequestError('miss', {
      code: 'P2025',
      clientVersion: 'test',
    });
    expect(isUniqueViolation(dup)).toBe(true);
    expect(isUniqueViolation(other)).toBe(false);
    expect(isUniqueViolation(new Error('no'))).toBe(false);
  });

  it('replays a correction only for the same application and body', () => {
    const dto = {
      organization_id: 'org-1',
      base_version: 1,
      correction_kind: 'FACT',
      reason: 'typo',
    };
    expect(correctionReplayOrConflict(stored, 'app-1', dto as never).id).toBe(
      'cor-1',
    );
    expect(() =>
      correctionReplayOrConflict(stored, 'app-2', dto as never),
    ).toThrow(DomainException);
  });
});
