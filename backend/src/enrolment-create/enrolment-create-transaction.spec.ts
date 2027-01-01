// The grant and second factor read inside the writing transaction has its own
// real-database proof (cohort-section-link.round3.repo-contract.test.ts).
jest.mock('../enrolment-read/section-link-authority.helper', () => ({
  ...jest.requireActual('../enrolment-read/section-link-authority.helper'),
  assertEnrolmentWriteAuthority: jest.fn(),
}));
import { ConflictException } from '@nestjs/common';
import { asPrisma } from '../common/testing/in-memory-where';
import { EnrolmentCreateService } from './enrolment-create.service';
import * as transaction from './enrolment-create-transaction.helper';

jest.mock('../auth/role-grants/school-capability-grants.helper', () => ({
  ...jest.requireActual('../auth/role-grants/school-capability-grants.helper'),
  schoolCapabilityGrants: jest
    .fn()
    .mockResolvedValue([{ organizationId: 'school' }]),
}));

const findReplay = jest.fn();
const tx = {
  $executeRaw: () => Promise.resolve(0),
  enrolment_memberships: { findFirst: findReplay },
};
const prisma = asPrisma({
  enrolment_memberships: tx.enrolment_memberships,
  $transaction: (run: (client: object) => unknown) => run(tx),
});
const dto = {
  organization_id: 'school',
  learner_id: 'learner',
  cohort_version_id: 'cohort',
  effective_from: '2026-01-02',
  prerequisite_record_id: 'prerequisite',
  intent_id: 'intent',
};

const view = {
  id: 'membership',
  organization_id: 'school',
  learner_id: 'learner',
  cohort_version_id: 'cohort',
  calendar_version_id: 'calendar',
  effective_from: '2026-01-02',
  status: 'active',
  prerequisite_record_id: 'prerequisite',
  intent_id: 'intent',
  created_at: '2026-01-02T00:00:00.000Z',
};

describe('BP-ENROLMENT-CREATE-001 shared transaction boundary for row 55', () => {
  beforeEach(() => {
    findReplay.mockReset();
    findReplay.mockResolvedValue(null);
  });

  it('single enrolment hands a stored membership for the same intent to the shared transaction', async () => {
    const stored = { id: 'membership', intent_id: 'intent' };
    findReplay.mockResolvedValue(stored);
    const create = jest
      .spyOn(transaction, 'createEnrolmentInTransaction')
      .mockResolvedValue(view);
    try {
      await new EnrolmentCreateService(prisma).create('tenant', 'actor', dto);
      expect(create).toHaveBeenCalledWith(tx, 'tenant', 'actor', dto, {
        replay: stored,
      });
    } finally {
      create.mockRestore();
    }
  });

  it('single enrolment delegates its locked transaction to the reusable membership transaction', async () => {
    const create = jest
      .spyOn(transaction, 'createEnrolmentInTransaction')
      .mockResolvedValue(view);
    try {
      const result = await new EnrolmentCreateService(prisma).create(
        'tenant',
        'actor',
        dto,
      );
      expect(create).toHaveBeenCalledTimes(1);
      // Every attempt scopes the replay before comparing the request digest.
      expect(findReplay).toHaveBeenCalledWith({
        where: {
          tenant_id: 'tenant',
          organization_id: 'school',
          intent_id: 'intent',
        },
      });
      expect(create).toHaveBeenCalledWith(tx, 'tenant', 'actor', dto, {
        replay: null,
      });
      expect(result.id).toBe('membership');
    } finally {
      create.mockRestore();
    }
  });

  it('keeps the school predicate on the race winner and the batch replay', async () => {
    const conflict = new ConflictException();
    findReplay.mockRejectedValueOnce(conflict);
    await expect(
      new EnrolmentCreateService(prisma).create('tenant', 'actor', dto),
    ).rejects.toBe(conflict);
    findReplay.mockRejectedValueOnce(conflict);
    await expect(
      transaction.createEnrolmentInTransaction(prisma, 'tenant', 'actor', dto),
    ).rejects.toBe(conflict);
    expect(findReplay).toHaveBeenCalledTimes(3);
    for (const [query] of findReplay.mock.calls) {
      expect(query).toEqual({
        where: {
          tenant_id: 'tenant',
          organization_id: 'school',
          intent_id: 'intent',
        },
      });
    }
  });
});
