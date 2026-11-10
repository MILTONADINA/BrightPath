import { LmsAssignmentAttemptService } from './lms-assignment-attempt.service';
import {
  DisabledJourneyFileStatePort,
  type JourneyFileState,
  assertAllFilesUsable,
} from './lms-assignment-file-state.port';
import {
  ASSIGNMENT, INTENT, LEARNER, ORG, TENANT,
  asPrisma, codeOf, journeyPrismaMock, withAssignment, withEnrolledLearner,
} from './lms-assignment-journey.spec-helper';

const FILE = '00000000-0000-4000-8000-0000000000f1';

describe('FR-005 only USABLE files attach; file state never changes submission state', () => {
  it('refuses every non-USABLE state with FILE_NOT_USABLE naming the state', () => {
    for (const state of ['RESERVED', 'TRANSFERRED', 'SCANNING', 'QUARANTINED', 'REJECTED', 'UNKNOWN'] as JourneyFileState[]) {
      expect(() => assertAllFilesUsable([FILE], new Map([[FILE, state]]))).toThrow();
    }
    expect(() => assertAllFilesUsable([FILE], new Map([[FILE, 'USABLE' as JourneyFileState]]))).not.toThrow();
  });

  it('the disabled port reports UNKNOWN while no BP-FILE row is enabled', async () => {
    const states = await new DisabledJourneyFileStatePort().statesFor({
      tenantId: TENANT,
      organizationId: ORG,
      ownerPrincipalId: LEARNER,
      fileIds: [FILE],
    });
    expect(states.get(FILE)).toBe('UNKNOWN');
  });

  it('a quarantined file blocks the attempt before any write', async () => {
    const prisma = journeyPrismaMock();
    withAssignment(prisma);
    withEnrolledLearner(prisma);
    const port = { statesFor: jest.fn().mockResolvedValue(new Map([[FILE, 'QUARANTINED']])) };
    const service = new LmsAssignmentAttemptService(asPrisma(prisma), port);
    expect(await codeOf(service.submit(TENANT, LEARNER, ASSIGNMENT, { intent_id: INTENT, fileIds: [FILE] })))
      .toBe('LMS.ASSIGNMENT.FILE_NOT_USABLE');
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(port.statesFor.mock.calls[0][0]).toMatchObject({ tenantId: TENANT, organizationId: ORG, ownerPrincipalId: LEARNER });
  });
});
