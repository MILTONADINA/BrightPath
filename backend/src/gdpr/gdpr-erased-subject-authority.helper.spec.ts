import { ForbiddenException, NotFoundException } from '@nestjs/common';
import {
  assertErasedSubjectReceiptAuthority,
  exportErasedSubjectReceipt,
} from './gdpr-erased-subject-authority.helper';
import { assertApprovedErasureCase } from './gdpr-erasure-case.guard';
import {
  ERASURE_COMPLETED_EVENT,
  parseRecordedCounts,
} from './gdpr-erasure-case-outcome.helper';
import {
  describeRestrictedCopies,
  restrictedCopies,
} from './gdpr-export-restriction.helper';

jest.mock('./gdpr-erasure-case.guard', () => ({
  assertApprovedErasureCase: jest.fn(),
}));
jest.mock('./gdpr-erasure-case-outcome.helper', () => ({
  ...jest.requireActual('./gdpr-erasure-case-outcome.helper'),
  parseRecordedCounts: jest.fn(),
}));
jest.mock('./gdpr-export-restriction.helper', () => ({
  restrictedCopies: jest.fn(),
  describeRestrictedCopies: jest.fn(),
}));

const approved = jest.mocked(assertApprovedErasureCase);
const parseCounts = jest.mocked(parseRecordedCounts);
const copies = jest.mocked(restrictedCopies);
const describeCopies = jest.mocked(describeRestrictedCopies);

const TENANT = 'tenant-a';
const SUBJECT = 'subject-1';
const ACTOR = { userId: 'dpo-1', organizationIds: ['school-a'] };
const ABSENT = 'User not found in this tenant';

function reader(rows: Array<{ id: string; metadata: unknown }>) {
  const findMany = jest.fn().mockResolvedValueOnce(rows).mockResolvedValue([]);
  return {
    prisma: {
      security_audit_events: { findMany },
      rights_cases: {},
      students: {},
    },
    findMany,
  };
}

const check = (prisma: unknown) =>
  assertErasedSubjectReceiptAuthority(
    prisma as never,
    SUBJECT,
    TENANT,
    ACTOR as never,
  );

beforeEach(() => jest.clearAllMocks());

describe('assertErasedSubjectReceiptAuthority (feature 83 FR-013/FR-015)', () => {
  it('reads only completion events of this exact tenant and subject', async () => {
    const { prisma, findMany } = reader([
      { id: 'e1', metadata: { rights_case_id: 'case-1' } },
    ]);
    approved.mockResolvedValue(undefined as never);

    await expect(check(prisma)).resolves.toBeUndefined();

    expect(findMany.mock.calls[0][0]).toMatchObject({
      where: {
        tenant_id: TENANT,
        user_id: SUBJECT,
        event_type: ERASURE_COMPLETED_EVENT,
      },
      select: { id: true, metadata: true },
    });
  });

  it('refuses as absent, without consulting any case, when no erasure was ever completed', async () => {
    const { prisma } = reader([]);

    await expect(check(prisma)).rejects.toThrow(new NotFoundException(ABSENT));

    expect(approved).not.toHaveBeenCalled();
  });

  it.each([
    ['null metadata', null],
    ['array metadata', ['case-1']],
    ['scalar metadata', 'case-1'],
    ['a completion that names no case', { erasure_counts: {} }],
    ['a non-string case id', { rights_case_id: 7 }],
  ])(
    'an audit row alone grants no authority: %s refuses as absent',
    async (_label, metadata) => {
      const { prisma } = reader([{ id: 'e1', metadata }]);

      await expect(check(prisma)).rejects.toThrow(
        new NotFoundException(ABSENT),
      );

      expect(approved).not.toHaveBeenCalled();
    },
  );

  it('binds every completion to its approved case in the caller scope before admitting', async () => {
    const first = { rights_case_id: 'case-1' };
    const second = { rights_case_id: 'case-2' };
    const { prisma } = reader([
      { id: 'e1', metadata: first },
      { id: 'e2', metadata: second },
    ]);
    approved.mockResolvedValue(undefined as never);

    await check(prisma);

    expect(parseCounts.mock.calls).toEqual([[first], [second]]);
    expect(approved.mock.calls).toEqual([
      [prisma, TENANT, SUBJECT, 'case-1', ACTOR],
      [prisma, TENANT, SUBJECT, 'case-2', ACTOR],
    ]);
  });

  it('gives a wrong-school or unapproved case the same answer as an absent subject (no existence oracle)', async () => {
    const { prisma } = reader([
      { id: 'e1', metadata: { rights_case_id: 'case-1' } },
    ]);
    approved.mockRejectedValue(new ForbiddenException('outside your school'));

    const refusal = await check(prisma).catch((e: unknown) => e);

    expect(refusal).toBeInstanceOf(NotFoundException);
    expect((refusal as NotFoundException).message).toBe(ABSENT);
  });

  it('refuses when a later completion is outside scope even though an earlier one was approved', async () => {
    const { prisma } = reader([
      { id: 'e1', metadata: { rights_case_id: 'case-1' } },
      { id: 'e2', metadata: { rights_case_id: 'case-2' } },
    ]);
    approved
      .mockResolvedValueOnce(undefined as never)
      .mockRejectedValueOnce(new ForbiddenException('outside your school'));

    await expect(check(prisma)).rejects.toThrow(new NotFoundException(ABSENT));
    expect(approved).toHaveBeenCalledTimes(2);
  });

  it('does not disguise an infrastructure fault as a refusal', async () => {
    const { prisma } = reader([
      { id: 'e1', metadata: { rights_case_id: 'case-1' } },
    ]);
    const fault = new Error('connection reset');
    approved.mockRejectedValue(fault);

    await expect(check(prisma)).rejects.toBe(fault);
  });

  it('fails closed when the recorded outcome of a completion is malformed', async () => {
    const { prisma } = reader([
      { id: 'e1', metadata: { rights_case_id: 'case-1' } },
    ]);
    const malformed = new Error('recorded erasure counts are malformed');
    parseCounts.mockImplementationOnce(() => {
      throw malformed;
    });

    await expect(check(prisma)).rejects.toBe(malformed);
    expect(approved).not.toHaveBeenCalled();
  });
});

describe('exportErasedSubjectReceipt (receipt only, never business data)', () => {
  it('returns an empty business payload with only the restriction receipt, and audits the export', async () => {
    const create = jest.fn().mockResolvedValue({});
    const prisma = { security_audit_events: { create }, clinic_visits: {} };
    const restricted = [{ category: 'medical', reason: 'retention' }];
    copies.mockResolvedValue(restricted as never);
    describeCopies.mockReturnValue('1 restricted copy');

    const result = await exportErasedSubjectReceipt(
      prisma as never,
      SUBJECT,
      TENANT,
      'json',
    );

    // No live membership: the helper asks for restrictions with NO learner ids.
    expect(copies).toHaveBeenCalledWith(prisma, TENANT, SUBJECT, []);
    expect(result.success).toBe(true);
    expect(result.data).toMatchObject({
      profile: null,
      enrollments: [],
      grades: [],
      attendance: [],
      medicalRecords: [],
      notifications: [],
      consents: [],
      parentalConsents: [],
      restricted,
      format: 'json',
    });
    expect(Number.isNaN(Date.parse(result.data.exportedAt))).toBe(false);
    expect(describeCopies).toHaveBeenCalledWith(restricted);
    expect(create).toHaveBeenCalledWith({
      data: {
        tenant_id: TENANT,
        user_id: SUBJECT,
        event_type: 'data_export_completed',
        severity: 'medium',
        description:
          'Erased subject restriction receipt in json format; 1 restricted copy',
        resolved: true,
      },
    });
  });

  it('does not report success when the export cannot be audited', async () => {
    const fault = new Error('audit store unavailable');
    const prisma = {
      security_audit_events: { create: jest.fn().mockRejectedValue(fault) },
      clinic_visits: {},
    };
    copies.mockResolvedValue([] as never);
    describeCopies.mockReturnValue('no restricted copies');

    await expect(
      exportErasedSubjectReceipt(prisma as never, SUBJECT, TENANT, 'csv'),
    ).rejects.toBe(fault);
  });
});
