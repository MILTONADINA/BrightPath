import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { ReleaseControlController } from './release-control.controller';
import { ReleaseControlService } from './release-control.service';
import { ReleaseDisableStateService } from './release-disable-state.service';

/** Feature 39 FR-015 release control; exports the disable state for the global gate. */
@Module({
  imports: [PrismaModule],
  controllers: [ReleaseControlController],
  providers: [ReleaseControlService, ReleaseDisableStateService],
  exports: [ReleaseDisableStateService],
})
export class ReleaseControlModule {}
