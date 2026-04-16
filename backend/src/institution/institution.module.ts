import { Module } from '@nestjs/common';
import { InstitutionController } from './institution.controller';
import { PrePrimaryService } from './services/pre-primary.service';
import { PrePrimaryAssessmentsService } from './services/pre-primary-assessments.service';
import { PrePrimaryMilestonesService } from './services/pre-primary-milestones.service';
import { PrePrimaryLogsService } from './services/pre-primary-logs.service';
import { PrimaryService } from './services/primary.service';
import { JssService } from './services/jss.service';
import { JssAssessmentsService } from './services/jss-assessments.service';
import { JssClubsService } from './services/jss-clubs.service';
import { SecondaryService } from './services/secondary.service';
import { SecondaryPrefectService } from './services/secondary-prefect.service';
import { SecondaryUniversityService } from './services/secondary-university.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [InstitutionController],
  providers: [
    PrePrimaryService,
    PrePrimaryAssessmentsService,
    PrePrimaryMilestonesService,
    PrePrimaryLogsService,
    PrimaryService,
    JssService,
    JssAssessmentsService,
    JssClubsService,
    SecondaryService,
    SecondaryPrefectService,
    SecondaryUniversityService,
  ],
  exports: [PrePrimaryService, PrimaryService, JssService, SecondaryService],
})
export class InstitutionModule {}
