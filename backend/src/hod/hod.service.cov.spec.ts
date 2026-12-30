jest.mock('./hod-capabilities.helper', () => ({
  findCallerHodDepartment: jest.fn(),
  resolveHodCapabilities: jest.fn(() => ['hod.read']),
}));

import { resolveHodCapabilities } from './hod-capabilities.helper';
import { HodService } from './hod.service';

describe('HodService.getCapabilities', () => {
  it('passes the caller role rows to the capability resolver', () => {
    const prisma = {};
    const service = new HodService(prisma as never, {} as never);
    const rows = [{ role: 'hod', organization_id: 'sch' }];
    expect(
      service.getCapabilities('user-1', 'tenant-1', rows as never),
    ).toEqual(['hod.read']);
    expect(resolveHodCapabilities).toHaveBeenCalledWith(
      prisma,
      'user-1',
      'tenant-1',
      rows,
    );
  });
});
