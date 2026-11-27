import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import { AdmissionsLeadConversionService } from './admissions-lead-conversion.service';

jest.mock('./admissions-lead-latest.helper', () => ({
  latestLeadDisposition: jest
    .fn()
    .mockResolvedValue('APPROVED_FOR_APPLICATION'),
}));

function dup() {
  return new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'test',
  });
}

const scope = { assert: jest.fn().mockResolvedValue(undefined) };
const audit = { log: jest.fn() };
const dto = { organization_id: 'org-1', intent_id: 'idem-test-1' };

function lead(over: Record<string, unknown> = {}) {
  return {
    id: 'lead-1',
    lead_state: 'PENDING_FOLLOW_UP',
    retention_expires_at: new Date(Date.now() + 86_400_000),
    ...over,
  };
}

describe('admissions lead conversion edges', () => {
  it('hides an expired lead and returns an existing lineage', async () => {
    const prisma = {
      admission_lead_conversions: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce(null),
      },
      admission_leads: {
        findFirst: jest
          .fn()
          .mockResolvedValue(lead({ retention_expires_at: new Date(0) })),
      },
    };
    const service = new AdmissionsLeadConversionService(
      prisma as never,
      audit as never,
      scope as never,
    );
    await expect(
      service.convert('tenant-1', 'lead-1', dto as never, 'actor-1'),
    ).rejects.toMatchObject({
      code: ErrorCode.RESOURCE_NOT_FOUND,
    });

    const existing = {
      id: 'conv-1',
      lead_id: 'lead-1',
      application_id: 'app-9',
      intent_id: 'other',
      created_at: new Date('2026-03-01T00:00:00.000Z'),
    };
    prisma.admission_lead_conversions.findFirst.mockReset();
    prisma.admission_lead_conversions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(existing);
    prisma.admission_leads.findFirst.mockResolvedValue(lead());
    await expect(
      service.convert('tenant-1', 'lead-1', dto as never, 'actor-1'),
    ).resolves.toMatchObject({
      id: 'conv-1',
      application_id: 'app-9',
    });
  });

  it('returns the winner of a unique race and refuses a reused intent with no lineage', async () => {
    const winner = {
      id: 'conv-2',
      lead_id: 'lead-1',
      application_id: 'app-2',
      intent_id: 'idem-test-1',
      created_at: new Date('2026-03-01T00:00:00.000Z'),
    };
    const prisma = {
      admission_lead_conversions: { findFirst: jest.fn() },
      admission_leads: { findFirst: jest.fn().mockResolvedValue(lead()) },
      $transaction: jest.fn().mockRejectedValue(dup()),
    };
    prisma.admission_lead_conversions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(winner);
    const service = new AdmissionsLeadConversionService(
      prisma as never,
      audit as never,
      scope as never,
    );
    await expect(
      service.convert('tenant-1', 'lead-1', dto as never, 'actor-1'),
    ).resolves.toMatchObject({
      id: 'conv-2',
    });

    prisma.$transaction.mockRejectedValue(dup());
    prisma.admission_lead_conversions.findFirst.mockReset();
    prisma.admission_lead_conversions.findFirst.mockResolvedValue(null);
    await expect(
      service.convert('tenant-1', 'lead-1', dto as never, 'actor-1'),
    ).rejects.toMatchObject({
      code: ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    });
  });

  it('conflicts when the lead state moves during the transaction', async () => {
    const tx = {
      admission_applications: {
        create: jest.fn().mockResolvedValue({ id: 'app-1' }),
      },
      admission_lead_conversions: {
        create: jest
          .fn()
          .mockResolvedValue({
            id: 'conv-3',
            lead_id: 'lead-1',
            application_id: 'app-1',
          }),
      },
      admission_leads: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
    };
    const prisma = {
      admission_lead_conversions: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      admission_leads: { findFirst: jest.fn().mockResolvedValue(lead()) },
      $transaction: jest.fn(async (fn: (t: unknown) => Promise<unknown>) =>
        fn(tx),
      ),
    };
    const service = new AdmissionsLeadConversionService(
      prisma as never,
      audit as never,
      scope as never,
    );
    await expect(
      service.convert('tenant-1', 'lead-1', dto as never, 'actor-1'),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_LEAD_STATE_CONFLICT,
    });
    expect(tx.admission_leads.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'lead-1',
          tenant_id: 'tenant-1',
          lead_state: 'PENDING_FOLLOW_UP',
        }),
      }),
    );
  });
});
