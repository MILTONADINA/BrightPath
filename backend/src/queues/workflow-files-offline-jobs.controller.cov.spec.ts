import { WorkflowFilesOfflineJobsController } from './workflow-files-offline-jobs.controller';

describe('workflow schedule version route', () => {
  it('delegates createVersion to the schedule service for the caller', async () => {
    const schedules = {
      createVersion: jest.fn().mockResolvedValue({ id: 'pol-1', version: 2 }),
    };
    const controller = new WorkflowFilesOfflineJobsController(
      schedules as never,
    );
    const dto = { timezone: 'UTC' };
    await expect(
      controller.createVersion(
        { id: 'nightly-import' } as never,
        dto as never,
        { user: { sub: 'actor-1' }, userRoles: ['platform_admin'] } as never,
      ),
    ).resolves.toEqual({ id: 'pol-1', version: 2 });
    expect(schedules.createVersion).toHaveBeenCalledWith(
      { userId: 'actor-1', roles: ['platform_admin'] },
      expect.any(String),
      'nightly-import',
      dto,
    );
  });
});
