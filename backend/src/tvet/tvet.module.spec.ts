import { MODULE_METADATA } from '@nestjs/common/constants';
import { FamilyRouteAdmissionGuard } from '../common/family-route-admission.guard';
import { FamilyRouteAdmissionMiddleware } from '../common/family-route-admission.middleware';
import { TvetModule } from './tvet.module';
import { TvetLogbookSyncController } from './tvet-logbook-sync.controller';
import { TvetService } from './tvet.service';

describe('TvetModule', () => {
  it('applies family route admission to every TVET controller', () => {
    const controllers = Reflect.getMetadata(
      MODULE_METADATA.CONTROLLERS,
      TvetModule,
    ) as unknown[];
    expect(controllers).toContain(TvetLogbookSyncController);
    const forRoutes = jest.fn();
    const apply = jest.fn().mockReturnValue({ forRoutes });
    new TvetModule().configure({ apply } as never);
    expect(apply).toHaveBeenCalledWith(FamilyRouteAdmissionMiddleware);
    // BM-238: a controller outside the middleware carries the same check as its
    // first guard.
    const fenced = forRoutes.mock.calls[0] as unknown[];
    for (const controller of controllers.filter((c) => !fenced.includes(c)))
      expect(
        (
          Reflect.getMetadata('__guards__', controller as object) as unknown[]
        )[0],
      ).toBe(FamilyRouteAdmissionGuard);
    expect(fenced).toHaveLength(controllers.length - 2);
  });

  it('exports only the TVET service', () => {
    expect(Reflect.getMetadata(MODULE_METADATA.EXPORTS, TvetModule)).toEqual([
      TvetService,
    ]);
  });
});
