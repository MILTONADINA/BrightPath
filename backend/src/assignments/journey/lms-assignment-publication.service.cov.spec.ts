import { Prisma } from '@prisma/client';
import { ErrorCode } from '../../common/errors/error-codes';
import { journeyDigest } from '../lms-assignment-journey.helper';
import { LMS_JOURNEY_OPERATION } from './lms-assignment-journey.operations';
import { enqueueExternalDeliveries } from './lms-assignment-notification.helper';
import {
  deriveAudience,
  latestVersionNo,
  publicationBody,
} from './lms-assignment-publication.helper';
import { LmsAssignmentPublicationService } from './lms-assignment-publication.service';

jest.mock('../lms-assignment-journey.helper', () => ({
  ...jest.requireActual('../lms-assignment-journey.helper'),
  resolveJourneyAssignment: jest.fn(),
  assertJourneyStaffAuthority: jest.fn(),
}));
jest.mock('./lms-assignment-publication.helper', () => ({
  deriveAudience: jest.fn(),
  latestVersionNo: jest.fn(),
  publicationBody: jest.fn(),
  writePublication: jest.fn(),
}));
jest.mock('./lms-assignment-notification.helper', () => ({
  enqueueExternalDeliveries: jest.fn(),
}));

import { resolveJourneyAssignment } from '../lms-assignment-journey.helper';

const scope = { tenantId: 'tenant-test-1', organizationId: 'org-test-1' };
const dto = { intent_id: 'idem-test-1', version: 2 } as never;
const digest = journeyDigest({
  op: LMS_JOURNEY_OPERATION.PUBLISH,
  tenantId: 'tenant-test-1',
  organizationId: 'org-test-1',
  assignmentId: 'asg-1',
  actorId: 'user-test-1',
  version: 2,
});
const uniqueError = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'test',
  });

function build(prior: unknown[] = []) {
  const queue = [...prior];
  const prisma = {
    assignment_publications: {
      findFirst: jest.fn(async () => (queue.length ? queue.shift() : null)),
    },
    assignment_deliveries: { findMany: jest.fn().mockResolvedValue([]) },
    $transaction: jest.fn().mockRejectedValue(uniqueError()),
  };
  return {
    prisma,
    service: new LmsAssignmentPublicationService(prisma as never),
  };
}

beforeEach(() => {
  (resolveJourneyAssignment as jest.Mock).mockReset().mockResolvedValue(scope);
  (latestVersionNo as jest.Mock).mockReset().mockResolvedValue(2);
  (deriveAudience as jest.Mock)
    .mockReset()
    .mockResolvedValue([{ principalId: 'p-1' }]);
  (publicationBody as jest.Mock)
    .mockReset()
    .mockResolvedValue({ publicationId: 'pub-1' });
  (enqueueExternalDeliveries as jest.Mock).mockReset();
});

describe('publish concurrent-duplicate handling', () => {
  it('returns the winner as a replay when the same intent committed first, queueing nothing', async () => {
    const h = build([null, { id: 'pub-1', effect_digest: digest }]);
    const out = await h.service.publish(
      'tenant-test-1',
      'user-test-1',
      'asg-1',
      dto,
    );
    expect(out).toEqual({ replayed: true, body: { publicationId: 'pub-1' } });
    expect(enqueueExternalDeliveries).not.toHaveBeenCalled();
  });

  it('answers a stale version when a concurrent publication won with no matching intent', async () => {
    const h = build([null, null]);
    await expect(
      h.service.publish('tenant-test-1', 'user-test-1', 'asg-1', dto),
    ).rejects.toMatchObject({
      code: ErrorCode.LMS_ASSIGNMENT_STALE_VERSION,
    });
    expect(enqueueExternalDeliveries).not.toHaveBeenCalled();
  });

  it('refuses the raced winner when its digest belongs to a different request', async () => {
    const h = build([null, { id: 'pub-1', effect_digest: 'other' }]);
    await expect(
      h.service.publish('tenant-test-1', 'user-test-1', 'asg-1', dto),
    ).rejects.toMatchObject({
      code: ErrorCode.LMS_ASSIGNMENT_INTENT_REUSED,
    });
  });

  it('rethrows a transaction failure that is not a unique violation', async () => {
    const h = build([null]);
    h.prisma.$transaction.mockRejectedValue(new Error('db down'));
    await expect(
      h.service.publish('tenant-test-1', 'user-test-1', 'asg-1', dto),
    ).rejects.toThrow('db down');
  });
});

describe('listDeliveries', () => {
  it('answers not found for a publication outside the assignment and leaf, reading no deliveries', async () => {
    const h = build();
    await expect(
      h.service.listDeliveries(
        'tenant-test-1',
        'user-test-1',
        'asg-1',
        'pub-9',
        {} as never,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.LMS_ASSIGNMENT_NOT_FOUND });
    expect(h.prisma.assignment_publications.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'pub-9',
          tenant_id: 'tenant-test-1',
          organization_id: 'org-test-1',
          assignment_id: 'asg-1',
        },
      }),
    );
    expect(h.prisma.assignment_deliveries.findMany).not.toHaveBeenCalled();
  });
});
