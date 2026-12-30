import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import { AdmissionsLeadFollowUpService } from './admissions-lead-followup.service';

jest.mock('./admissions-lead-latest.helper', () => ({
  latestLeadDisposition: jest.fn().mockResolvedValue(null),
}));

function dup() {
  return new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'test',
  });
}

const scope = {
  assert: jest.fn().mockResolvedValue(undefined),
  holds: jest.fn().mockResolvedValue(true),
};
const audit = { log: jest.fn() };
const dto = {
  organization_id: 'org-1',
  intent_id: 'idem-test-1',
  purpose: 'enrol',
  channel: 'web',
  disposition: 'NO_ANSWER',
  assigned_owner_id: 'owner-1',
};

describe('admissions lead follow-up edges', () => {
  it('hides a lead past retention and a replay whose lead is gone', async () => {
    const prisma = {
      admission_lead_followups: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      admission_leads: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'lead-1',
          purpose: 'enrol',
          channel: 'web',
          lead_state: 'PENDING_FOLLOW_UP',
          retention_expires_at: new Date(0),
        }),
      },
    };
    const service = new AdmissionsLeadFollowUpService(
      prisma as never,
      audit as never,
      scope as never,
    );
    await expect(
      service.record('tenant-1', 'lead-1', dto as never, 'actor-1'),
    ).rejects.toMatchObject({
      code: ErrorCode.RESOURCE_NOT_FOUND,
    });

    prisma.admission_lead_followups.findFirst.mockResolvedValue({
      id: 'fu-1',
      lead_id: 'lead-9',
      organization_id: 'org-1',
      purpose: 'enrol',
      channel: 'web',
      disposition: 'NO_ANSWER',
      intent_id: 'idem-test-1',
    });
    prisma.admission_leads.findFirst.mockResolvedValue(null);
    await expect(
      service.record('tenant-1', 'lead-1', dto as never, 'actor-1'),
    ).rejects.toMatchObject({
      code: ErrorCode.RESOURCE_NOT_FOUND,
    });
  });

  it('refuses a reused intent that did not persist a follow-up', async () => {
    const prisma = {
      admission_lead_followups: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      admission_leads: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'lead-1',
          purpose: 'enrol',
          channel: 'web',
          lead_state: 'PENDING_FOLLOW_UP',
          retention_expires_at: new Date(Date.now() + 86_400_000),
        }),
      },
      $transaction: jest.fn().mockRejectedValue(dup()),
    };
    const service = new AdmissionsLeadFollowUpService(
      prisma as never,
      audit as never,
      scope as never,
    );
    await expect(
      service.record('tenant-1', 'lead-1', dto as never, 'actor-1'),
    ).rejects.toMatchObject({
      code: ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    });
  });
});
