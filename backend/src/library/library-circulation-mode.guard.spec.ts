import {
  ExecutionContext,
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { ROLES_KEY } from '../auth/roles.decorator';
import { FeatureFlagsService } from '../feature-flags/feature-flags.service';
import { LibraryCirculationController } from './library-circulation.controller';
import { LibraryController } from './library.controller';
import { LibraryFinesController } from './library-fines.controller';
import { LibraryStudentController } from './library-student.controller';
import {
  LIBRARY_CUSTODY_FLAG,
  LibraryCustodyCirculationGuard,
  LibraryLegacyCirculationGuard,
} from './library-circulation-mode.guard';
import { double } from '../../test/support/test-double';

const TENANT = '7f1c9a2e-4b6d-4f8a-9c21-2a5e6d7b8c90';

const contextFor = (user?: { tenant_id?: string }) =>
  double<ExecutionContext>({
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  });

describe('LibraryLegacyCirculationGuard (rollout step 4: one source of truth per tenant)', () => {
  const isEnabled = jest.fn();
  const guard = new LibraryLegacyCirculationGuard(
    double<FeatureFlagsService>({
      isEnabled,
    }),
  );

  beforeEach(() => isEnabled.mockReset());

  it('allows the legacy write while the tenant has not switched on custody transitions', async () => {
    isEnabled.mockResolvedValue(false);
    await expect(
      guard.canActivate(contextFor({ tenant_id: TENANT })),
    ).resolves.toBe(true);
    expect(isEnabled).toHaveBeenCalledWith(LIBRARY_CUSTODY_FLAG, TENANT);
    expect(LIBRARY_CUSTODY_FLAG).toBe('library.custody');
  });

  it('answers the single disabled-operation response once custody is on', async () => {
    isEnabled.mockResolvedValue(true);
    const refused = await guard
      .canActivate(contextFor({ tenant_id: TENANT }))
      .catch((error: unknown) => error as NotFoundException);
    expect(refused).toBeInstanceOf(NotFoundException);
    expect((refused as NotFoundException).getResponse()).toMatchObject({
      statusCode: 404,
      code: 'RELEASE.OPERATION.DISABLED',
    });
  });

  it('fails closed when the mode cannot be read, whatever the cause', async () => {
    isEnabled.mockRejectedValue(new Error('flag store down'));
    const refused = await guard
      .canActivate(contextFor({ tenant_id: TENANT }))
      .catch((error: unknown) => error as ServiceUnavailableException);
    expect(refused).toBeInstanceOf(ServiceUnavailableException);
    expect(
      (refused as ServiceUnavailableException).getResponse(),
    ).toMatchObject({ code: 'LIBRARY.CIRCULATION_MODE.UNAVAILABLE' });
  });

  it('refuses a principal with no tenant before the flag is ever read', async () => {
    await expect(
      guard.canActivate(contextFor(undefined)),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(guard.canActivate(contextFor({}))).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(isEnabled).not.toHaveBeenCalled();
  });
});

describe('LibraryCustodyCirculationGuard (the complement: custody writes need the flag ON)', () => {
  const isEnabled = jest.fn();
  const guard = new LibraryCustodyCirculationGuard(
    Object.assign(Object.create(FeatureFlagsService.prototype), { isEnabled }),
  );

  beforeEach(() => isEnabled.mockReset());

  it('allows a custody write once the tenant runs on custody transitions', async () => {
    isEnabled.mockResolvedValue(true);
    await expect(
      guard.canActivate(contextFor({ tenant_id: TENANT })),
    ).resolves.toBe(true);
    expect(isEnabled).toHaveBeenCalledWith(LIBRARY_CUSTODY_FLAG, TENANT);
  });

  it('answers the single disabled-operation response while the tenant is on the legacy counters', async () => {
    isEnabled.mockResolvedValue(false);
    const refused = await guard
      .canActivate(contextFor({ tenant_id: TENANT }))
      .catch((error: unknown) => error as NotFoundException);
    expect(refused).toBeInstanceOf(NotFoundException);
    expect((refused as NotFoundException).getResponse()).toMatchObject({
      statusCode: 404,
      code: 'RELEASE.OPERATION.DISABLED',
    });
  });

  it('fails closed when the mode cannot be read', async () => {
    isEnabled.mockRejectedValue(new Error('flag store down'));
    const refused = await guard
      .canActivate(contextFor({ tenant_id: TENANT }))
      .catch((error: unknown) => error as ServiceUnavailableException);
    expect(refused).toBeInstanceOf(ServiceUnavailableException);
    expect(
      (refused as ServiceUnavailableException).getResponse(),
    ).toMatchObject({ code: 'LIBRARY.CIRCULATION_MODE.UNAVAILABLE' });
  });

  it('gates exactly the custody loan and return writes, so the two modes never both write', () => {
    const proto = LibraryCirculationController.prototype;
    const guardsOf = (handler: (...args: never[]) => unknown) =>
      (Reflect.getMetadata(GUARDS_METADATA, handler) ?? []) as unknown[];
    for (const handler of [proto.commitLoan, proto.recordReturn]) {
      expect(guardsOf(handler)).toContain(LibraryCustodyCirculationGuard);
      expect(guardsOf(handler)).not.toContain(LibraryLegacyCirculationGuard);
    }
    for (const handler of [proto.borrowBook, proto.returnBook]) {
      expect(guardsOf(handler)).not.toContain(LibraryCustodyCirculationGuard);
      expect(guardsOf(handler)).toContain(LibraryLegacyCirculationGuard);
    }
  });
});

describe('which routes the rollout flag governs (route inventory)', () => {
  const guardsOf = (controller: { prototype: object }, handler: string) =>
    (Reflect.getMetadata(
      GUARDS_METADATA,
      (controller.prototype as Record<string, unknown>)[handler] as object,
    ) ?? []) as unknown[];

  it('gates exactly the two legacy circulation WRITES, for the desk roles only', () => {
    for (const handler of ['borrowBook', 'returnBook']) {
      expect(guardsOf(LibraryCirculationController, handler)).toContain(
        LibraryLegacyCirculationGuard,
      );
      expect(
        Reflect.getMetadata(
          ROLES_KEY,
          LibraryCirculationController.prototype[
            handler as 'borrowBook' | 'returnBook'
          ],
        ),
      ).toEqual(['admin', 'librarian']);
    }
  });

  it('gates the legacy book create, update and delete for the desk roles only (a custody tenant must not mint or drop a book with no title)', () => {
    for (const handler of ['createBook', 'updateBook', 'deleteBook'] as const) {
      expect(guardsOf(LibraryController, handler)).toContain(
        LibraryLegacyCirculationGuard,
      );
      expect(
        Reflect.getMetadata(ROLES_KEY, LibraryController.prototype[handler]),
      ).toEqual(['admin', 'librarian']);
    }
  });

  it('gates the legacy catalogue writes with the circulation flag and leaves every other library route, the custody routes and the legacy reads ungated', () => {
    const controllers = [
      LibraryCirculationController,
      LibraryController,
      LibraryFinesController,
      LibraryStudentController,
    ];
    const gated: string[] = [];
    for (const controller of controllers) {
      for (const handler of Object.getOwnPropertyNames(controller.prototype)) {
        if (handler === 'constructor') continue;
        if (
          guardsOf(controller, handler).includes(LibraryLegacyCirculationGuard)
        )
          gated.push(`${controller.name}.${handler}`);
      }
    }
    expect(gated.sort()).toEqual([
      'LibraryCirculationController.borrowBook',
      'LibraryCirculationController.returnBook',
      'LibraryController.createBook',
      'LibraryController.deleteBook',
      'LibraryController.updateBook',
    ]);
  });
});
