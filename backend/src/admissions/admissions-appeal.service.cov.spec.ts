import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import { AdmissionsAppealService } from './admissions-appeal.service';

function dup() {
  return new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'test',
  });
}

const scope = { assert: jest.fn().mockResolvedValue(undefined) };
const audit = { log: jest.fn() };

describe('admissions appeal service races', () => {
  it('replays a unique winner and refuses a second pending appeal', async () => {
    const winner = {
      id: 'appeal-1',
      application_id: 'app-1',
      decision_id: 'dec-1',
      appeal_state: 'PENDING',
      resolution: null,
      resolved_at: null,
      intent_id: 'idem-test-1',
      created_at: new Date('2026-01-01T00:00:00.000Z'),
      organization_id: 'org-1',
      filed_by: 'filer',
      filed_reason: 'why',
    };
    const prisma = {
      admission_appeals: { findFirst: jest.fn() },
      admission_decisions: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'dec-1', application_id: 'app-1' }),
      },
      $transaction: jest.fn().mockRejectedValue(dup()),
    };
    prisma.admission_appeals.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(winner);
    const service = new AdmissionsAppealService(
      prisma as never,
      audit as never,
      scope as never,
    );
    const dto = {
      organization_id: 'org-1',
      intent_id: 'idem-test-1',
      reason: 'why',
    };
    await expect(
      service.fileAppeal('tenant-1', 'dec-1', dto as never, 'filer'),
    ).resolves.toMatchObject({
      id: 'appeal-1',
    });

    prisma.admission_appeals.findFirst.mockResolvedValue(null);
    await expect(
      service.fileAppeal('tenant-1', 'dec-1', dto as never, 'filer'),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_APPEAL_DUPLICATE,
    });
  });

  it('refuses a conflicted reviewer and a missing decision', async () => {
    const appeal = {
      id: 'appeal-1',
      decision_id: 'dec-1',
      filed_by: 'filer',
      appeal_state: 'PENDING',
      organization_id: 'org-1',
    };
    const prisma = {
      admission_appeals: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce(appeal)
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce(appeal),
      },
      admission_decisions: {
        findFirst: jest.fn().mockResolvedValue({ decided_by: 'resolver' }),
      },
    };
    const service = new AdmissionsAppealService(
      prisma as never,
      audit as never,
      scope as never,
    );
    const dto = {
      organization_id: 'org-1',
      intent_id: 'idem-test-2',
      resolution: 'UPHELD',
      reason: 'ok',
    };
    await expect(
      service.resolveAppeal('tenant-1', 'appeal-1', dto as never, 'resolver'),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_APPEAL_REVIEWER_CONFLICTED,
    });
    prisma.admission_decisions.findFirst.mockResolvedValue(null);
    await expect(
      service.resolveAppeal('tenant-1', 'appeal-1', dto as never, 'other'),
    ).rejects.toMatchObject({
      code: ErrorCode.RESOURCE_NOT_FOUND,
    });
  });
});
