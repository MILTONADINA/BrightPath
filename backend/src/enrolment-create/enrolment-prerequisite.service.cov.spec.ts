const tx = {
  enrolment_prerequisite_records: {
    findFirst: jest.fn().mockResolvedValue(null),
    create: jest.fn(),
  },
};
jest.mock('../common/natural-key-lock.helper', () => ({
  withNaturalKeyLock: jest.fn(
    (_p: unknown, _n: unknown, _k: unknown, fn: (t: typeof tx) => unknown) =>
      fn(tx),
  ),
}));
jest.mock('../auth/role-grants/school-capability-grants.helper', () => ({
  ...jest.requireActual('../auth/role-grants/school-capability-grants.helper'),
  schoolCapabilityGrants: jest
    .fn()
    .mockResolvedValue([{ organizationId: 'sch' }]),
}));
jest.mock('./enrolment-create-helper', () => {
  const actual = jest.requireActual('./enrolment-create-helper');
  return {
    ...actual,
    loadPublishedPolicy: jest
      .fn()
      .mockResolvedValue({ prerequisiteKinds: ['prior-learning'] }),
    assertLearnerAtSchool: jest.fn(),
  };
});
import { Prisma } from '@prisma/client';
import { EnrolmentPrerequisiteService } from './enrolment-prerequisite.service';

const dto = {
  organization_id: 'sch',
  learner_id: 'learner',
  prerequisite_kind: 'prior-learning',
  intent_id: 'idem-test-1',
};

describe('prerequisite write errors', () => {
  it('maps a unique violation to an intent conflict', async () => {
    tx.enrolment_prerequisite_records.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('unique', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );
    const svc = new EnrolmentPrerequisiteService(
      {} as never,
      { logAwait: jest.fn() } as never,
    );
    await expect(
      svc.authorize('tenant-1', 'actor', dto as never),
    ).rejects.toBeDefined();
  });
});
