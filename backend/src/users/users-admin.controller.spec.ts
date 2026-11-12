import 'reflect-metadata';
import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { UsersAdminController } from './users-admin.controller';

/**
 * O-21-2 (DECIDED 2026-10-09): POST /users is a role-string account path and
 * is denied before any read or write. The other user-admin routes are out of
 * this change and keep forwarding to their services.
 */
describe('UsersAdminController', () => {
  const usersService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    getProfilesWithRoles: jest.fn(),
  };
  const usersRolesService = { getUserRoles: jest.fn() };
  const controller = new UsersAdminController(
    usersService as never,
    usersRolesService as never,
  );
  const principal = { sub: 'u-1', tenant_id: 't-1' } as never;

  afterEach(() => jest.clearAllMocks());

  it('POST /users answers 404 RELEASE.OPERATION.DISABLED and never creates', () => {
    let caught: unknown = null;
    try {
      (controller.create as (...args: unknown[]) => unknown)(
        principal,
        { full_name: 'New User', role: 'admin' },
        { organizationScope: { organizationIds: ['org-1'] } },
      );
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(DomainException);
    expect((caught as DomainException).code).toBe(
      ErrorCode.RELEASE_OPERATION_DISABLED,
    );
    expect((caught as DomainException).getStatus()).toBe(404);
    expect(usersService.create).not.toHaveBeenCalled();
  });

  it('POST /users keeps its route and ADMIN role metadata', () => {
    const fn = UsersAdminController.prototype.create;
    expect(Reflect.getMetadata(PATH_METADATA, fn)).toBe('/');
    expect(Reflect.getMetadata(METHOD_METADATA, fn)).toBe(RequestMethod.POST);
    expect(Reflect.getMetadata(ROLES_KEY, fn)).toEqual([UserRole.ADMIN]);
  });

  it('GET /users still forwards the tenant scope to the directory read', () => {
    usersService.findAll.mockReturnValue({ data: [] });
    controller.findAll(principal, undefined, {});
    expect(usersService.findAll).toHaveBeenCalledWith('t-1', undefined, {});
  });
});
