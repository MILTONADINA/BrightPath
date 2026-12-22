import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import {
  ParticipationDefinitionApprover,
  RefuseParticipationDefinitionApprover,
} from './participation-definition-approver.port';
import { ParticipationDefinitionLifecycleStore } from './participation-definition-lifecycle.helper';
import { ParticipationDefinitionLifecycleService } from './participation-definition-lifecycle.service';
import { ParticipationDefinitionPrismaStore } from './participation-definition-prisma.store';

/** Not imported by a shared module here: registration belongs to its owner. */
@Module({
  imports: [PrismaModule],
  providers: [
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
