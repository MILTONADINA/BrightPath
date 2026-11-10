import { Module } from '@nestjs/common';
import { DisciplinaryController } from './disciplinary.controller';
import { DisciplinaryHearingsController } from './disciplinary-hearings.controller';
import { DisciplinarySanctionsController } from './disciplinary-sanctions.controller';
import { DisciplinaryActionsController } from './disciplinary-actions.controller';
import { DisciplinaryCounselingController } from './disciplinary-counseling.controller';
import { ConductIntakeController } from './conduct/conduct-intake.controller';
import { ConductIntakeService } from './conduct/conduct-intake.service';
import { DisciplinaryService } from './disciplinary.service';
import { DisciplinaryIncidentsService } from './disciplinary-incidents.service';
import { DisciplinaryHearingsService } from './disciplinary-hearings.service';
import { DisciplinaryCounselingService } from './disciplinary-counseling.service';
import { DisciplinaryStatsService } from './disciplinary-stats.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [
    DisciplinaryController,
    DisciplinaryActionsController,
    DisciplinaryHearingsController,
    DisciplinarySanctionsController,
    DisciplinaryCounselingController,
    ConductIntakeController,
  ],
  providers: [
    DisciplinaryService,
    DisciplinaryIncidentsService,
    DisciplinaryHearingsService,
    DisciplinaryCounselingService,
    DisciplinaryStatsService,
    ConductIntakeService,
  ],
  exports: [DisciplinaryService],
})
export class DisciplinaryModule {}
