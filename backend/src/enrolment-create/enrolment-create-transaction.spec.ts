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

const findReplay = jest.fn();
const tx = { enrolment_memberships: { findFirst: findReplay } };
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
      await new EnrolmentCreateService({} as PrismaService).create(
        'tenant',
        'actor',
        dto,
      );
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
      const result = await new EnrolmentCreateService(
        {} as PrismaService,
      ).create('tenant', 'actor', dto);
      expect(create).toHaveBeenCalledTimes(1);
      // The replay read is the service's own, tenant-scoped, and its result is handed on.
      expect(findReplay).toHaveBeenCalledWith({
        where: { tenant_id: 'tenant', intent_id: 'intent' },
      });
      expect(create).toHaveBeenCalledWith(tx, 'tenant', 'actor', dto, {
        replay: null,
      });
      expect(result.id).toBe('membership');
    } finally {
      create.mockRestore();
    }
  });
});
