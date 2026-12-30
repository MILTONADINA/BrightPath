import { MODULE_METADATA } from '@nestjs/common/constants';
import { BoardingModule } from './boarding.module';
import { BoardingController } from './boarding.controller';
import { BoardingService } from './boarding.service';

describe('BoardingModule', () => {
  it('should be defined', () => {
    // The module is wired: it serves its HTTP controller and provides its
    // service (an unwired module compiles but routes nothing).
    const controllers: unknown[] =
      Reflect.getMetadata(MODULE_METADATA.CONTROLLERS, BoardingModule) ?? [];
    const providers: unknown[] =
      Reflect.getMetadata(MODULE_METADATA.PROVIDERS, BoardingModule) ?? [];
    expect(controllers).toContain(BoardingController);
    expect(providers).toContain(BoardingService);
  });
});
