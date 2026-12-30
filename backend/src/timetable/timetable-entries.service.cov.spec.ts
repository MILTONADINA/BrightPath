import { resolveActorCapabilityOrganizationScope } from '../common/organization-scope.helper';
import { TimetableEntriesService } from './timetable-entries.service';

jest.mock('../common/organization-scope.helper', () => ({
  resolveActorCapabilityOrganizationScope: jest.fn().mockResolvedValue({
    tenantWide: true,
    organizationIds: [],
  }),
}));

describe('TimetableEntriesService.clearByClass', () => {
  it('deletes entries inside the caller school scope', async () => {
    const prisma = {
      timetable_entries: {
        deleteMany: jest.fn().mockResolvedValue({ count: 2 }),
      },
    };
    const service = new TimetableEntriesService(prisma as never);
    await expect(
      service.clearByClass('section-1', 'tenant-1', 'actor-1'),
    ).resolves.toEqual({
      success: true,
      deleted: 2,
    });
    expect(prisma.timetable_entries.deleteMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          class_section_id: 'section-1',
          tenant_id: 'tenant-1',
        }),
      }),
    );
    expect(resolveActorCapabilityOrganizationScope).toHaveBeenCalled();
  });
});
