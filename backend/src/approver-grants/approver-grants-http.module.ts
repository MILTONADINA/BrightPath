import { Module } from '@nestjs/common';
import { ApproverGrantsModule } from './approver-grants.module';
import { ApproverNominationsController } from './approver-nominations.controller';
import { ApproverNominationsService } from './approver-nominations.service';
import { PrismaModule } from '../prisma/prisma.module';

/** The HTTP surface, apart from ApproverGrantsModule: the modules that import
 * that one to ask the check must not mount the routes.
 */
@Module({
  imports: [ApproverGrantsModule, PrismaModule],
  controllers: [ApproverNominationsController],
  providers: [ApproverNominationsService],
})
export class ApproverGrantsHttpModule {}
