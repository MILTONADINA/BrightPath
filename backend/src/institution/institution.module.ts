import { Module } from '@nestjs/common';
import { InstitutionController } from './institution.controller';
import { InstitutionPrePrimaryController } from './institution-pre-primary.controller';
import { InstitutionPrePrimaryLogsController } from './institution-pre-primary-logs.controller';
import { InstitutionPrePrimaryToiletLogsController } from './institution-pre-primary-toilet-logs.controller';
import { InstitutionPrimaryController } from './institution-primary.controller';
import { InstitutionJssController } from './institution-jss.controller';
import { InstitutionJssCareerController } from './institution-jss-career.controller';
import { InstitutionJssClubsController } from './institution-jss-clubs.controller';
import { InstitutionSecondaryController } from './institution-secondary.controller';
import { InstitutionSecondaryPrefectController } from './institution-secondary-prefect.controller';
import { InstitutionSecondaryUniController } from './institution-secondary-uni.controller';
import { InstitutionSecondaryCourseRegController } from './institution-secondary-course-reg.controller';
import { InstitutionStatsController } from './institution-stats.controller';
import { InstitutionPrimaryHomeworkController } from './institution-primary-homework.controller';
import { InstitutionJssPathwayController } from './institution-jss-pathway.controller';
import { PortalCompatController } from './portal-compat.controller';
import { PortalCompatService } from './services/portal-compat.service';
import { InstitutionStatsService } from './services/institution-stats.service';
import { InstitutionPrimaryHomeworkService } from './services/institution-primary-homework.service';
import { InstitutionJssPathwayService } from './services/institution-jss-pathway.service';
import { PrePrimaryService } from './services/pre-primary.service';
import { PrePrimaryAssessmentsService } from './services/pre-primary-assessments.service';
import { PrePrimaryMilestonesService } from './services/pre-primary-milestones.service';
import { PrePrimaryLogsService } from './services/pre-primary-logs.service';
import { PrimaryService } from './services/primary.service';
import { JssService } from './services/jss.service';
import { JssAssessmentsService } from './services/jss-assessments.service';
import { JssClubsService } from './services/jss-clubs.service';
import { JssClubMembershipService } from './services/jss-club-membership.service';
import { SecondaryService } from './services/secondary.service';
import { SecondaryPrefectService } from './services/secondary-prefect.service';
import { SecondaryUniversityService } from './services/secondary-university.service';
import { SecondaryCareerAssessmentService } from './services/secondary-career-assessment.service';
import { SecondaryCareerListService } from './services/secondary-career-list.service';
import { SecondarySubjectCombinationService } from './services/secondary-subject-combination.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [
    InstitutionController,
    InstitutionPrePrimaryController,
    InstitutionPrePrimaryLogsController,
    InstitutionPrePrimaryToiletLogsController,
    InstitutionPrimaryController,
    InstitutionJssController,
    InstitutionJssCareerController,
    InstitutionJssClubsController,
    InstitutionSecondaryController,
    InstitutionSecondaryPrefectController,
    InstitutionSecondaryUniController,
    InstitutionSecondaryCourseRegController,
    InstitutionStatsController,
    InstitutionPrimaryHomeworkController,
    InstitutionJssPathwayController,
    PortalCompatController,
  ],
  providers: [
    PortalCompatService,
    InstitutionStatsService,
    InstitutionPrimaryHomeworkService,
    InstitutionJssPathwayService,
    PrePrimaryService,
    PrePrimaryAssessmentsService,
    PrePrimaryMilestonesService,
    PrePrimaryLogsService,
    PrimaryService,
    JssService,
    JssAssessmentsService,
    JssClubsService,
    JssClubMembershipService,
    SecondaryService,
    SecondaryPrefectService,
    SecondaryUniversityService,
    SecondaryCareerAssessmentService,
    SecondaryCareerListService,
    SecondarySubjectCombinationService,
  ],
  exports: [PrePrimaryService, PrimaryService, JssService, SecondaryService],
})
export class InstitutionModule {}
