import type { ExecutionContext } from '@nestjs/common';
import { requestAuthorizationSnapshot } from '../../auth/request-authorization-snapshot.helper';
import { ActingSchoolNarrowGuard } from './acting-school-narrow.guard';

jest.mock('../../auth/request-authorization-snapshot.helper', () => ({
  requestAuthorizationSnapshot: jest.fn(),
}));

describe('ActingSchoolNarrowGuard', () => {
  const guard = new ActingSchoolNarrowGuard({} as never);
  const snapshot = jest.mocked(requestAuthorizationSnapshot);
  const run = (held: string[], headers: Record<string, unknown> = {}) => {
    const req = {
      headers,
      organizationScope: { tenantWide: false, organizationIds: held },
    };
    const context = {
      switchToHttp: () => ({ getRequest: () => req }),
    } as unknown as ExecutionContext;
    return guard.canActivate(context).then(() => req.organizationScope);
  };

  beforeEach(() => snapshot.mockResolvedValue({ leafSchoolId: null } as never));

  it('refuses a person at two schools who names none', async () => {
    await expect(run(['a', 'b'])).rejects.toThrow('not granted at this school');
  });

  it('narrows to the held school a header names, and to no other', async () => {
    await expect(run(['a', 'b'], { 'x-school-id': 'b' })).resolves.toEqual({
      tenantWide: false,
      organizationIds: ['b'],
    });
    await expect(run(['a'], { 'x-school-id': 'c' })).rejects.toThrow();
    await expect(run(['a'], { 'x-organization-id': 'c' })).rejects.toThrow();
  });

  it('refuses a header sent as a list', async () => {
    await expect(run(['a'], { 'x-school-id': ['a', 'b'] })).rejects.toThrow();
  });

  it('takes the single school of a session that names none', async () => {
    snapshot.mockResolvedValue({ leafSchoolId: 'a' } as never);
    await expect(run(['a'])).resolves.toMatchObject({ organizationIds: ['a'] });
  });
});
