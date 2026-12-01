import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { EnrolmentCreateService } from './enrolment-create.service';
import * as transaction from './enrolment-create-transaction.helper';

jest.mock('../common/natural-key-lock.helper', () => ({
  withNaturalKeyLock: jest.fn(
    (
      _client: unknown,
      _namespace: string,
      _keys: string[],
      run: (tx: object) => unknown,
    ) => run(tx),
  ),
}));
jest.mock('../auth/role-grants/school-capability-grants.helper', () => ({
  ...jest.requireActual('../auth/role-grants/school-capability-grants.helper'),
  schoolCapabilityGrants: jest
    .fn()
    .mockResolvedValue([{ organizationId: 'school' }]),
}));

const tx = {};
const dto = {
  organization_id: 'school',
  learner_id: 'learner',
  cohort_version_id: 'cohort',
  effective_from: '2026-01-02',
  prerequisite_record_id: 'prerequisite',
  intent_id: 'intent',
};

describe('BP-ENROLMENT-CREATE-001 shared transaction boundary for row 55', () => {
  it('single enrolment delegates its locked transaction to the reusable membership transaction', async () => {
    const create = jest
      .spyOn(transaction, 'createEnrolmentInTransaction')
      .mockResolvedValue({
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
      });
    try {
      const result = await new EnrolmentCreateService(
        {} as PrismaService,
      ).create('tenant', 'actor', dto);
      expect(create).toHaveBeenCalledTimes(1);
      expect(create).toHaveBeenCalledWith(
        tx as Prisma.TransactionClient,
        'tenant',
        'actor',
        dto,
      );
      expect(result.id).toBe('membership');
    } finally {
      create.mockRestore();
    }
  });
});
