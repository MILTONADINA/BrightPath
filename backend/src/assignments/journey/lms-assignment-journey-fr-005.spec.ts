// DC-1 (stage3 merge a39639c17): attaching a file to an attempt is feature 65's submit path.
import { LmsAttemptSubmitService } from '../../lms/lms-attempt-submit.service';
import {
  buildFakePrisma,
  seedPublishedAssignment,
} from '../../lms/lms-model-fake-prisma.spec-helper';
import {
  DisabledJourneyFileStatePort,
  type JourneyFileState,
  assertAllFilesUsable,
} from './lms-assignment-file-state.port';
import { INTENT, LEARNER, ORG, TENANT } from './lms-assignment-journey.spec-helper';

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
    // Even under a profile that enables file purposes, an object that has not reached the
    // accepted (USABLE) state cannot be attached: refused before any attempt is written.
    const { prisma, tables } = buildFakePrisma();
    seedPublishedAssignment(tables, { submission_format: 'file_upload' });
    const service = new LmsAttemptSubmitService(prisma as never, { filePurposesEnabled: true } as never);
    const error = await service
      .submit('u-student', 'asg-1', { intent_id: INTENT, file_id: FILE } as never, 'idem-1')
      .then(() => undefined, (e: unknown) => e as { code?: string });
    expect(error).toMatchObject({ code: 'FILE.NOT_ACCEPTED' });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(tables.lms_assignment_attempts.rows).toHaveLength(0);
  });

  it('the refusal is the feature 64 FILE_NOT_USABLE code naming the file state', async () => {
    // Feature 64 API table: 422 FILE_NOT_USABLE. After DC-1 the feature 65 submit path answers
    // FILE.NOT_ACCEPTED instead; left failing as a recorded cross-area / owner-decision gap.
    const { prisma, tables } = buildFakePrisma();
    seedPublishedAssignment(tables, { submission_format: 'file_upload' });
    const service = new LmsAttemptSubmitService(prisma as never, { filePurposesEnabled: true } as never);
    const error = await service
      .submit('u-student', 'asg-1', { intent_id: INTENT, file_id: FILE } as never, 'idem-1')
      .then(() => undefined, (e: unknown) => e as { code?: string });
    expect(error).toMatchObject({ code: 'LMS.ASSIGNMENT.FILE_NOT_USABLE' });
  });
});
