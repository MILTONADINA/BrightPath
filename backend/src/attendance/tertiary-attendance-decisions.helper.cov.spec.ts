import { resolveTertiaryActor } from './tertiary-attendance-decisions.helper';
import { attendanceSchoolScope } from './attendance-configured-session-read.helper';

jest.mock('./attendance-configured-session-read.helper', () => ({
  attendanceSchoolScope: jest.fn().mockResolvedValue('org-1'),
}));

describe('resolveTertiaryActor', () => {
  it('uses the verified session tenant, actor and school leaf', async () => {
    const req = {
      user: { sub: 'user-1', tenant_id: 'tenant-1' },
      tenantId: 'tenant-1',
      organizationScope: { tenantWide: false, organizationIds: ['org-1'] },
    };
    await expect(resolveTertiaryActor({} as never, req)).resolves.toEqual({
      tenantId: 'tenant-1',
      userId: 'user-1',
      organizationId: 'org-1',
    });
    expect(attendanceSchoolScope).toHaveBeenCalledWith(
      expect.anything(),
      'user-1',
      'tenant-1',
      req.organizationScope,
    );
  });
});
