import { ErrorCode } from '../common/errors/error-codes';

jest.mock('./lms-assignment-model-access.helper', () => ({
  loadAssignmentForStaff: jest.fn(),
  raceToNull: jest.fn(async () => null),
  versionConflict: jest.fn(
    (_t: string, _a: string, v: number) => new Error(`conflict@${v}`),
  ),
}));
jest.mock('./lms-assignment-policy-resolve.helper', () => ({
  resolvePolicyOrRefuse: jest.fn(async () => ({
    due_instant: new Date('2026-12-01T00:00:00Z'),
  })),
}));
jest.mock('./lms-assignment-extension-input.helper', () => ({
  changedFields: jest.fn(() => ['due_local']),
  mergeExtensionInput: jest.fn((c: unknown) => c),
}));
jest.mock('./lms-assignment-publish-view.helper', () => ({
  loadPublishView: jest.fn(),
  replayTransition: jest.fn(),
}));
jest.mock('./lms-assignment-transition-write.helper', () => ({
  writePolicyTransition: jest.fn(),
}));
jest.mock('./lms-creator-assignment-version.helper', () => ({
  currentCreatorAssignmentVersion: jest.fn(async () => 4),
}));
jest.mock('./lms-policy-write.helper', () => ({
  lmsRequestDigest: jest.fn(() => 'digest'),
}));

import { loadAssignmentForStaff } from './lms-assignment-model-access.helper';
import { replayTransition } from './lms-assignment-publish-view.helper';
import { LmsAssignmentExtensionService } from './lms-assignment-extension.service';
import { LmsAssignmentPublishService } from './lms-assignment-publish.service';

const prisma = {
  profiles: { findUnique: jest.fn() },
  lms_assignment_policy_versions: {
    findFirstOrThrow: jest.fn(async () => ({
      version: 1,
      due_instant: new Date('2026-11-01T00:00:00Z'),
    })),
  },
  $transaction: jest.fn(),
};
const published = {
  lifecycle_state: 'published',
  policy_version: 1,
  assignment_version: 3,
  organization_id: 'o1',
};

beforeEach(() => {
  jest.clearAllMocks();
  prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
  (replayTransition as jest.Mock).mockResolvedValue(null);
});

describe.each([
  [
    'extension',
    () => new LmsAssignmentExtensionService(prisma as never),
    (s: unknown) =>
      (s as LmsAssignmentExtensionService).extend(
        'u1',
        'a1',
        {
          intent_id: 'i1',
          base_version: 3,
          kind: 'extension',
          reason: 'r',
        } as never,
        [],
      ),
    { ...published },
  ],
  [
    'publish',
    () => new LmsAssignmentPublishService(prisma as never),
    (s: unknown) =>
      (s as LmsAssignmentPublishService).publish(
        'u1',
        'a1',
        { intent_id: 'i1', base_version: 3 } as never,
        [],
      ),
    {
      lifecycle_state: 'draft',
      assignment_version: 3,
      creator_assignment_version: 4,
      organization_id: 'o1',
    },
  ],
])('%s service', (_name, make, call, assignment) => {
  it('refuses a profile without a tenant before reading anything', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
    await expect(call(make())).rejects.toMatchObject({
      response: expect.objectContaining({ code: ErrorCode.TENANT_NOT_FOUND }),
    });
    expect(loadAssignmentForStaff).not.toHaveBeenCalled();
  });

  it('answers the concurrent winner when the transition race is lost', async () => {
    (loadAssignmentForStaff as jest.Mock).mockResolvedValue(assignment);
    const view = { id: 'winner' };
    (replayTransition as jest.Mock)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(view);
    await expect(call(make())).resolves.toBe(view);
    expect((replayTransition as jest.Mock).mock.calls[1].slice(1, 5)).toEqual([
      't1',
      'a1',
      'i1',
      'digest',
    ]);
  });

  it('reports a version conflict when the race was lost and no winner committed', async () => {
    (loadAssignmentForStaff as jest.Mock).mockResolvedValue(assignment);
    await expect(call(make())).rejects.toThrow('conflict@3');
  });
});
