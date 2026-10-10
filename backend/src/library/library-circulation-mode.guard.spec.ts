import {
  ExecutionContext,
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
  LibraryLegacyCirculationGuard,
} from './library-circulation-mode.guard';

const TENANT = '7f1c9a2e-4b6d-4f8a-9c21-2a5e6d7b8c90';

const contextFor = (user?: { tenant_id?: string }) =>
  ({
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  }) as unknown as ExecutionContext;

describe('LibraryLegacyCirculationGuard (rollout step 4: one source of truth per tenant)', () => {
  const isEnabled = jest.fn();
  const guard = new LibraryLegacyCirculationGuard({
    isEnabled,
  } as unknown as FeatureFlagsService);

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

  it('asks about the verified tenant, or the global flag when there is no principal', async () => {
    isEnabled.mockResolvedValue(false);
    await guard.canActivate(contextFor(undefined));
    expect(isEnabled).toHaveBeenCalledWith(LIBRARY_CUSTODY_FLAG, undefined);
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

  it('leaves every other library route, the custody routes and the legacy reads ungated by it', () => {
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
    ]);
  });
});
