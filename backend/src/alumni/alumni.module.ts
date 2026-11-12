import { Module } from '@nestjs/common';
import { AlumniController } from './alumni.controller';
import { AlumniContributionsController } from './alumni-contributions.controller';
import { AlumniContributionModelController } from './alumni-contribution-model.controller';
import { AlumniContributionIndexController } from './alumni-contribution-index.controller';
import { AlumniContributionCustodyController } from './alumni-contribution-custody.controller';
import { AlumniContributionReadController } from './alumni-contribution-read.controller';
import { AlumniEventsController } from './alumni-events.controller';
import { AlumniEmploymentController } from './alumni-employment.controller';
import { AlumniService } from './alumni.service';
import { AlumniStatsService } from './alumni-stats.service';
import { AlumniRecordsService } from './alumni-records.service';
import { AlumniEventsService } from './alumni-events.service';
import { PrismaModule } from '../prisma/prisma.module';
import { AlumniCollectionPagesController } from './alumni-collection-pages.controller';
import { AlumniCollectionPagesService } from './alumni-collection-pages.service';
import { AlumniDirectoryMentorshipController } from './alumni-directory-mentorship.controller';
import { AlumniDirectoryService } from './alumni-directory.service';
import { AlumniWithdrawalBoundaryService } from './alumni-withdrawal-boundary.service';
import { AlumniDmScopeService } from './alumni-dm-scope.service';
import { AlumniDmOperationGuard } from './alumni-dm-operation.guard';
import {
  ALUMNI_DM_ENABLED_OPERATIONS,
  DEFAULT_ALUMNI_DM_ENABLED_OPERATIONS,
} from './alumni-dm-operations';
import {
  ALUMNI_DM_CAPABILITY_GRANTS,
  DenyAllAlumniDmCapabilityGrants,
} from './alumni-dm-capability-grants.port';
import { AlumniMentorshipController } from './alumni-mentorship.controller';
import { AlumniSuccessStoriesController } from './alumni-success-stories.controller';
import { AlumniSuccessStoriesService } from './alumni-success-stories.service';
import { AlumniMentorshipMeasuresController } from './alumni-mentorship-measures.controller';
import { AlumniMentorshipMeasuresService } from './alumni-mentorship-measures.service';
import { AlumniMentorshipRelationshipController } from './alumni-mentorship-relationship.controller';
import { AlumniMentorshipMatchService } from './alumni-mentorship-match.service';
import { AlumniMentorshipReviewService } from './alumni-mentorship-review.service';
import { AlumniMentorshipRelationshipService } from './alumni-mentorship-relationship.service';
import {
  ALUMNI_MENTORSHIP_IDENTITY,
  UnboundAlumniMentorshipIdentity,
} from './alumni-mentorship-identity.port';
import {
  ALUMNI_FIELD_GRANTS,
  NoGrantsAlumniFieldGrantReader,
} from './alumni-field-grants.port';

@Module({
  imports: [PrismaModule],
  controllers: [
    // Static-path controllers MUST register before AlumniController, whose
    // @Get(':id') otherwise shadows /alumni/events, /alumni/contributions/all,
    // etc. (the literal segment hits ParseUUIDPipe → 400 "uuid is expected").
    AlumniCollectionPagesController,
    AlumniDirectoryMentorshipController,
    AlumniSuccessStoriesController,
    AlumniContributionsController,
    AlumniContributionModelController,
    AlumniContributionIndexController,
    AlumniContributionCustodyController,
    // After AlumniContributionsController: its static /alumni/contributions/all
    // must match before the `:id` read route (US-44.1, FR-007).
    AlumniContributionReadController,
    AlumniEventsController,
    AlumniEmploymentController,
    AlumniMentorshipController,
    AlumniMentorshipRelationshipController,
    AlumniMentorshipMeasuresController,
    AlumniController,
  ],
  providers: [
    AlumniService,
    AlumniStatsService,
    AlumniRecordsService,
    AlumniEventsService,
    AlumniCollectionPagesService,
    // Feature 45: fail-closed defaults (no admitted operation, no grants).
    AlumniDirectoryService,
    AlumniWithdrawalBoundaryService,
    AlumniDmScopeService,
    AlumniDmOperationGuard,
    AlumniMentorshipMatchService,
    AlumniMentorshipReviewService,
    AlumniMentorshipRelationshipService,
    AlumniMentorshipMeasuresService,
    AlumniSuccessStoriesService,
    {
      provide: ALUMNI_MENTORSHIP_IDENTITY,
      useClass: UnboundAlumniMentorshipIdentity,
    },
    {
      provide: ALUMNI_DM_ENABLED_OPERATIONS,
      useValue: DEFAULT_ALUMNI_DM_ENABLED_OPERATIONS,
    },
    {
      provide: ALUMNI_DM_CAPABILITY_GRANTS,
      useClass: DenyAllAlumniDmCapabilityGrants,
    },
    { provide: ALUMNI_FIELD_GRANTS, useClass: NoGrantsAlumniFieldGrantReader },
  ],
  exports: [AlumniService, AlumniWithdrawalBoundaryService],
})
export class AlumniModule {}
