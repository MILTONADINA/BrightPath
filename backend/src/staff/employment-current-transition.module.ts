import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { EmploymentCurrentTransitionController } from './employment-current-transition.controller';
import { EmploymentCurrentTransitionService } from './employment-current-transition.service';
import { EmploymentExitSubjectsController } from './employment-exit-subjects.controller';
import { EmploymentExitSubjectsService } from './employment-exit-subjects.service';

@Module({
  imports: [PrismaModule],
  controllers: [
    EmploymentCurrentTransitionController,
    EmploymentExitSubjectsController,
  ],
  providers: [
    EmploymentCurrentTransitionService,
    EmploymentExitSubjectsService,
  ],
})
export class EmploymentCurrentTransitionModule {}
