import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { ReleaseControlController } from './release-control.controller';
import { ReleaseControlService } from './release-control.service';
import { ReleaseDisableStateService } from './release-disable-state.service';
import { RELEASE_CATALOGUE_ENTRIES_TOKEN } from '../release-catalogue/release-catalogue.tokens';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';

/** Feature 39 FR-015 release control; exports the disable state for the global gate. */
@Module({
  imports: [PrismaModule],
  controllers: [ReleaseControlController],
  providers: [
    ReleaseControlService,
    ReleaseDisableStateService,
    {
      provide: RELEASE_CATALOGUE_ENTRIES_TOKEN,
      useValue: RELEASE_CATALOGUE_ENTRIES,
    },
  ],
  exports: [ReleaseDisableStateService],
})
export class ReleaseControlModule {}
