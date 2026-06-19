import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { AutomationWorkflowsService } from './automation-workflows.service';
import { AutomationWorkflowExecutionsService } from './automation-workflow-executions.service';
import { AutomationWorkflowsController } from './automation-workflows.controller';

/**
 * Communication automation-workflow engine: list/create/update/toggle/delete
 * workflows plus execution history. Registered separately from the large
 * CommunicationModule to keep wiring focused.
 */
@Module({
  imports: [PrismaModule],
  providers: [AutomationWorkflowsService, AutomationWorkflowExecutionsService],
  controllers: [AutomationWorkflowsController],
  exports: [AutomationWorkflowsService],
})
export class AutomationWorkflowsModule {}
