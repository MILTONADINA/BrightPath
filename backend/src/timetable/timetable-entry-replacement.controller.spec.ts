import { TimetableEntryReplacementController } from './timetable-entry-replacement.controller';
import { TimetableEntryReplacementService } from './timetable-entry-replacement.service';

describe('TimetableEntryReplacementController', () => {
  it('derives tenant and actor from the authenticated request', async () => {
    const replacement = {
      replace: jest.fn().mockResolvedValue({ success: true, created: 1 }),
    };
    const controller = new TimetableEntryReplacementController(
      replacement as unknown as TimetableEntryReplacementService,
    );
    const entries = [{ day_of_week: 'monday' }] as any;

    await controller.replace(
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      { entries },
      { user: { tenant_id: 'tenant-1', sub: 'user-1' } } as any,
    );

    expect(replacement.replace).toHaveBeenCalledWith(
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      entries,
      'tenant-1',
      'user-1',
    );
  });
});
