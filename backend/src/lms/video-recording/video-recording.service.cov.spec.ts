import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { VideoRecordingService } from './video-recording.service';

jest.mock('./video-recording-host.helper', () => ({
  lessonInHostScope: jest.fn(),
  lessonForEmergencyStop: jest.fn(),
  isCurrentHost: jest.fn(),
  requireCurrentHost: jest.fn(),
}));
jest.mock('./video-recording-store.helper', () => ({
  lessonRowWhere: jest.fn(() => ({
    tenant_id: 'tenant-1',
    lesson_id: 'lesson-1',
  })),
  latestAuthorization: jest.fn(),
  activeRecording: jest.fn(),
  latestRecording: jest.fn(),
  transitionRecording: jest.fn(),
  writeRecordingAudit: jest.fn(),
}));
jest.mock('./video-recording-view.helper', () => ({
  recordingStartFacts: jest.fn((facts: unknown) => facts),
  toRecordingStateView: jest.fn(
    (_s: unknown, row: { id?: string; state?: string } | null) => ({
      id: row?.id ?? null,
      state: row?.state ?? null,
    }),
  ),
  rethrowRecordingConflict: jest.fn((error: unknown) => {
    throw error;
  }),
}));
jest.mock('./video-recording-emergency.helper', () => ({
  emergencyStopActive: jest.fn(),
}));
jest.mock('../../common/graph-lms-video-provider-policy-helper', () => ({
  evaluateRecordingStart: jest.fn(),
  nextRecordingState: jest.fn(),
}));

const host = jest.requireMock('./video-recording-host.helper');
const store = jest.requireMock('./video-recording-store.helper');
const emergency = jest.requireMock('./video-recording-emergency.helper');
const policy = jest.requireMock(
  '../../common/graph-lms-video-provider-policy-helper',
);

const scope = {
  tenantId: 'tenant-1',
  organizationId: 'org-1',
  lessonId: 'lesson-1',
};
const id = { tenantId: 'tenant-1', actorId: 'actor-1' };
const grant = { id: 'grant-1' };

function service(prisma: object) {
  const authority = { assertRecordOperationEnabled: jest.fn() };
  return new VideoRecordingService(prisma as never, authority as never);
}

describe('VideoRecordingService edges', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    host.lessonInHostScope.mockResolvedValue(scope);
    host.lessonForEmergencyStop.mockResolvedValue(scope);
    host.isCurrentHost.mockResolvedValue(true);
    host.requireCurrentHost.mockResolvedValue(undefined);
    store.latestAuthorization.mockResolvedValue(grant);
    store.writeRecordingAudit.mockResolvedValue(undefined);
  });

  it('replays a start that already recorded the intent', async () => {
    const prisma = {
      lms_recordings: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'rec-1', state: 'recording' }),
      },
    };
    await expect(
      service(prisma).start(id, 'lesson-1', { intent_id: 'idem-test-1' }),
    ).resolves.toEqual({
      id: 'rec-1',
      state: 'recording',
    });
  });

  it('refuses a start the policy does not allow', async () => {
    policy.evaluateRecordingStart.mockReturnValue({
      allowed: false,
      missing: ['host'],
      withdrawn: false,
    });
    const prisma = {
      lms_recordings: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    await expect(
      service(prisma).start(id, 'lesson-1', { intent_id: 'idem-test-1' }),
    ).rejects.toMatchObject({
      code: 'LMS.VIDEO.RECORDING_NOT_AUTHORIZED',
    });
  });

  it('refuses when the grant was withdrawn or a recording is already active', async () => {
    policy.evaluateRecordingStart.mockReturnValue({
      allowed: true,
      missing: [],
      withdrawn: false,
    });
    const tx = {
      lms_recording_authorizations: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      lms_recordings: { create: jest.fn() },
    };
    const prisma = {
      lms_recordings: { findFirst: jest.fn().mockResolvedValue(null) },
      $transaction: (fn: (t: typeof tx) => Promise<unknown>) => fn(tx),
    };
    await expect(
      service(prisma).start(id, 'lesson-1', { intent_id: 'idem-test-1' }),
    ).rejects.toMatchObject({
      code: 'LMS.VIDEO.RECORDING_NOT_AUTHORIZED',
    });

    tx.lms_recording_authorizations.updateMany.mockResolvedValue({ count: 1 });
    store.activeRecording.mockResolvedValue({ id: 'live' });
    await expect(
      service(prisma).start(id, 'lesson-1', { intent_id: 'idem-test-2' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rethrows a non-domain failure from the start transaction', async () => {
    policy.evaluateRecordingStart.mockReturnValue({
      allowed: true,
      missing: [],
      withdrawn: false,
    });
    store.activeRecording.mockResolvedValue(null);
    const boom = new Prisma.PrismaClientKnownRequestError('dup', {
      code: 'P2002',
      clientVersion: 't',
    });
    const tx = {
      lms_recording_authorizations: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      lms_recordings: { create: jest.fn().mockRejectedValue(boom) },
    };
    const prisma = {
      lms_recordings: { findFirst: jest.fn().mockResolvedValue(null) },
      $transaction: (fn: (t: typeof tx) => Promise<unknown>) => fn(tx),
    };
    await expect(
      service(prisma).start(id, 'lesson-1', { intent_id: 'idem-test-3' }),
    ).rejects.toBe(boom);
  });

  it('reports the latest recording when stop finds nothing active', async () => {
    store.activeRecording.mockResolvedValue(null);
    store.latestRecording.mockResolvedValue({ id: 'old', state: 'stopped' });
    const prisma = {
      $transaction: (fn: (tx: object) => Promise<unknown>) => fn({}),
    };
    await expect(
      service(prisma).stop(id, 'lesson-1', { intent_id: 'idem-test-1' }),
    ).resolves.toEqual({
      id: 'old',
      state: 'stopped',
    });
  });

  it('conflicts when the stop transition loses the race', async () => {
    store.activeRecording.mockResolvedValue({ id: 'live' });
    policy.nextRecordingState.mockReturnValue(null);
    const prisma = {
      $transaction: (fn: (tx: object) => Promise<unknown>) => fn({}),
    };
    await expect(
      service(prisma).stop(id, 'lesson-1', { intent_id: 'idem-test-1' }),
    ).rejects.toBeInstanceOf(ConflictException);
    policy.nextRecordingState.mockReturnValue('stopped');
    store.transitionRecording.mockResolvedValue(false);
    await expect(
      service(prisma).stop(id, 'lesson-1', { intent_id: 'idem-test-1' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('stops an active recording and emergency-stops through the helper', async () => {
    store.activeRecording.mockResolvedValue({ id: 'live' });
    policy.nextRecordingState.mockReturnValue('stopped');
    store.transitionRecording.mockResolvedValue(true);
    const prisma = {
      $transaction: (fn: (tx: object) => Promise<unknown>) => fn({}),
    };
    await expect(
      service(prisma).stop(id, 'lesson-1', { intent_id: 'idem-test-1' }),
    ).resolves.toEqual({
      id: 'live',
      state: 'stopped',
    });
    emergency.emergencyStopActive.mockResolvedValue({
      id: 'live',
      state: 'emergency_stopped',
    });
    await expect(
      service(prisma).emergencyStop(id, 'lesson-1', {
        intent_id: 'idem-test-1',
        reason: 'safety',
      }),
    ).resolves.toEqual({ id: 'live', state: 'emergency_stopped' });
  });
});
