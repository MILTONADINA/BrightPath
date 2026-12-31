import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { EmploymentCurrentTransitionController } from './employment-current-transition.controller';
import { EmploymentCurrentTransitionService } from './employment-current-transition.service';

@Module({
  imports: [PrismaModule],
  controllers: [EmploymentCurrentTransitionController],
  providers: [EmploymentCurrentTransitionService],
})
export class EmploymentCurrentTransitionModule {}
