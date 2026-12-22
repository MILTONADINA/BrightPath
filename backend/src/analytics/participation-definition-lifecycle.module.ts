import { Module, Scope } from '@nestjs/common';
import { REQUEST } from '@nestjs/core';
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { PrismaModule } from '../prisma/prisma.module';
import {
  ParticipationDefinitionApprover,
  ParticipationDefinitionApproverDirectory,
} from './participation-definition-approver.port';
import { ParticipationDefinitionController } from './participation-definition.controller';
import { ParticipationDefinitionLifecycleStore } from './participation-definition-lifecycle.helper';
import { ParticipationDefinitionLifecycleService } from './participation-definition-lifecycle.service';
import { ParticipationDefinitionPrismaStore } from './participation-definition-prisma.store';

/**
 * FR-013 calls the family `participation_indicator_definition`; the closed
 * grant list calls it `analytics.participation_definition`.
 */
const GRANT_FAMILY = 'analytics.participation_definition';

/** Imported by AnalyticsModule. Both ports ask the school-named approver grant. */
@Module({
  imports: [PrismaModule, ApproverGrantsModule],
  controllers: [ParticipationDefinitionController],
  providers: [
    {
      provide: ParticipationDefinitionApproverDirectory,
      scope: Scope.REQUEST,
      inject: [NamedApproverService, REQUEST],
      useFactory: (
        named: NamedApproverService,
        request: { user?: { sub?: string } },
      ): ParticipationDefinitionApproverDirectory => ({
        // Asked only after the caller was refused: "not named yet" is the
        // one answer that means the school has nobody who could approve.
        hasNamedApprover: async (schoolId) => {
          const caller = request.user?.sub;
          if (!caller) return false;
          return (
            (await named.decision(schoolId, GRANT_FAMILY, caller)) !==
            'APPROVER_NOT_NAMED_YET'
          );
        },
      }),
    },
    ParticipationDefinitionLifecycleService,
    {
      provide: ParticipationDefinitionLifecycleStore,
      useClass: ParticipationDefinitionPrismaStore,
    },
    {
      provide: ParticipationDefinitionApprover,
      scope: Scope.REQUEST,
      inject: [NamedApproverService],
      useFactory: (
        named: NamedApproverService,
      ): ParticipationDefinitionApprover => ({
        isNamedApprover: (schoolId, _family, personId, tx) =>
          named.isNamedApprover(schoolId, GRANT_FAMILY, personId, tx),
      }),
    },
  ],
  exports: [ParticipationDefinitionLifecycleService],
})
export class ParticipationDefinitionLifecycleModule {}
