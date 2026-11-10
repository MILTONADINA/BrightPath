import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { ClinicalEmergencyController } from './clinical-emergency.controller';
import { ClinicalEmergencyActionService } from './clinical-emergency-action.service';
import {
  EMERGENCY_DISPATCH_PORT,
  EMERGENCY_WINDOW_PORT,
  UnconfiguredEmergencyDispatch,
  UnconfiguredEmergencyWindow,
} from './clinical-emergency.ports';

@Module({
  imports: [PrismaModule],
  controllers: [ClinicalEmergencyController],
  providers: [
    ClinicalEmergencyActionService,
    { provide: EMERGENCY_WINDOW_PORT, useClass: UnconfiguredEmergencyWindow },
    {
      provide: EMERGENCY_DISPATCH_PORT,
      useClass: UnconfiguredEmergencyDispatch,
    },
  ],
  exports: [ClinicalEmergencyActionService],
})
export class ClinicalEmergencyModule {}
