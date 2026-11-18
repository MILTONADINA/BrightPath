jest.mock('../common/organization-scope.helper', () => {
  const actual = jest.requireActual('../common/organization-scope.helper');
  return {
    ...actual,
    resolveActorRoleRows: jest.fn(async () => [{ role: 'admin' }]),
    rolesEffectiveInOrganization: jest.fn(() => ['teacher']),
  };
});

import { isResourceLibraryManager } from './library-resource-access.helper';
import {
  resolveActorRoleRows,
  rolesEffectiveInOrganization,
} from '../common/organization-scope.helper';

describe('isResourceLibraryManager', () => {
  it('uses every role when no school is named and the school roles otherwise', async () => {
    const prisma = { tag: 'prisma' };
    await expect(
      isResourceLibraryManager(prisma as never, 'tenant-1', 'actor-1'),
    ).resolves.toBe(true);
    expect(resolveActorRoleRows).toHaveBeenCalledWith(
      prisma,
      'tenant-1',
      'actor-1',
    );

    await expect(
      isResourceLibraryManager(
        prisma as never,
        'tenant-1',
        'actor-1',
        'school-1',
      ),
    ).resolves.toBe(false);
    expect(rolesEffectiveInOrganization).toHaveBeenCalledWith(
      [{ role: 'admin' }],
      'school-1',
    );
  });
});
