import { NotFoundException, RequestMethod } from '@nestjs/common';
import * as capabilities from '../common/capabilities/alumni-profile-consent.capabilities';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { AlumniSelfVisibilityController } from './alumni-self-visibility.controller';
import { AlumniSelfVisibilityService } from './alumni-self-visibility.service';

/** J181 / alumni.self.field_visibility.list. */
describe('alumni.self.field_visibility.list', () => {
  const findMany = jest.fn();
  const resolveSubject = jest.fn();
  const service = () =>
    new AlumniSelfVisibilityService(
      { alumni_field_visibility_grants: { findMany } } as never,
      {} as never,
      {} as never,
      { resolveSubject } as never,
    );

  afterEach(() => jest.restoreAllMocks());

  it('is GET alumni/me/visibility behind session and role guards', () => {
    const handler = AlumniSelfVisibilityController.prototype.visibility;
    expect(Reflect.getMetadata('path', AlumniSelfVisibilityController)).toBe(
      'alumni/me',
    );
    expect(Reflect.getMetadata('path', handler)).toBe('visibility');
    expect(Reflect.getMetadata('method', handler)).toBe(RequestMethod.GET);
    expect(
      Reflect.getMetadata('__guards__', AlumniSelfVisibilityController),
    ).toEqual([SupabaseGuard, RolesGuard]);
  });

  it('answers not-found before any read while the subject surface is closed', async () => {
    await expect(service().ownVisibility('t-1', 'u-1')).rejects.toThrow(
      NotFoundException,
    );
    expect(resolveSubject).not.toHaveBeenCalled();
    expect(findMany).not.toHaveBeenCalled();
  });

  // The surface switch is replaced here only to prove the scoping behind it;
  // no admission through the running route is claimed.
  it('refuses a login with no bound alumnus', async () => {
    jest
      .spyOn(capabilities, 'assertAlumniSubjectSurfaceEnabled')
      .mockImplementation(() => undefined);
    resolveSubject.mockResolvedValue(null);
    await expect(service().ownVisibility('t-1', 'u-1')).rejects.toThrow();
    expect(findMany).not.toHaveBeenCalled();
  });
});
