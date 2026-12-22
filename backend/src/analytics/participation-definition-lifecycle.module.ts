import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import {
  ParticipationDefinitionApprover,
  ParticipationDefinitionApproverDirectory,
  RefuseParticipationDefinitionApprover,
  RefuseParticipationDefinitionApproverDirectory,
} from './participation-definition-approver.port';
import { ParticipationDefinitionController } from './participation-definition.controller';
import { ParticipationDefinitionLifecycleStore } from './participation-definition-lifecycle.helper';
import { ParticipationDefinitionLifecycleService } from './participation-definition-lifecycle.service';
import { ParticipationDefinitionPrismaStore } from './participation-definition-prisma.store';

/** Imported by AnalyticsModule; refusing ports until the grant source binds. */
@Module({
  imports: [PrismaModule],
  controllers: [ParticipationDefinitionController],
  providers: [
    {
      provide: ParticipationDefinitionApproverDirectory,
      useClass: RefuseParticipationDefinitionApproverDirectory,
    },
    ParticipationDefinitionLifecycleService,
    {
      provide: ParticipationDefinitionLifecycleStore,
      useClass: ParticipationDefinitionPrismaStore,
    },
    {
      provide: ParticipationDefinitionApprover,
      useClass: RefuseParticipationDefinitionApprover,
    },
  ],
  exports: [ParticipationDefinitionLifecycleService],
})
export class ParticipationDefinitionLifecycleModule {}
