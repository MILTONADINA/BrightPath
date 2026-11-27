import {
  VideoRecordingController,
  recordingIdentity,
} from './video-recording.controller';

describe('VideoRecordingController', () => {
  const recordings = {
    start: jest.fn().mockResolvedValue({ state: 'recording' }),
    stop: jest.fn().mockResolvedValue({ state: 'stopped' }),
    emergencyStop: jest.fn().mockResolvedValue({ state: 'stopped' }),
  };
  const controller = new VideoRecordingController(recordings as never);
  const req = { user: { tenant_id: 'tenant-1', sub: 'actor-1' } };
  const dto = { intent_id: 'idem-test-1' };

  it('builds the recording identity from the verified request', () => {
    expect(recordingIdentity(req as never)).toEqual({
      tenantId: 'tenant-1',
      actorId: 'actor-1',
    });
  });

  it('forwards start, stop and emergency stop with that identity', async () => {
    await expect(
      controller.start(req as never, 'lesson-1', dto as never),
    ).resolves.toEqual({ state: 'recording' });
    await expect(
      controller.stop(req as never, 'lesson-1', dto as never),
    ).resolves.toEqual({ state: 'stopped' });
    await expect(
      controller.emergencyStop(req as never, 'lesson-1', {
        ...dto,
        reason: 'safety',
      } as never),
    ).resolves.toEqual({
      state: 'stopped',
    });
    expect(recordings.start).toHaveBeenCalledWith(
      { tenantId: 'tenant-1', actorId: 'actor-1' },
      'lesson-1',
      dto,
    );
    expect(recordings.stop).toHaveBeenCalledWith(
      { tenantId: 'tenant-1', actorId: 'actor-1' },
      'lesson-1',
      dto,
    );
    expect(recordings.emergencyStop).toHaveBeenCalledWith(
      { tenantId: 'tenant-1', actorId: 'actor-1' },
      'lesson-1',
      { intent_id: 'idem-test-1', reason: 'safety' },
    );
  });
});
