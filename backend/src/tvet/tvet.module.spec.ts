import { MODULE_METADATA } from '@nestjs/common/constants';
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
    expect(forRoutes).toHaveBeenCalledWith(...controllers);
  });

  it('exports only the TVET service', () => {
    expect(Reflect.getMetadata(MODULE_METADATA.EXPORTS, TvetModule)).toEqual([
      TvetService,
    ]);
  });
});
