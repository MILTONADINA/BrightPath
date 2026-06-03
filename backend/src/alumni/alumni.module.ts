import { Module } from '@nestjs/common';
import { AlumniController } from './alumni.controller';
import { AlumniContributionsController } from './alumni-contributions.controller';
import { AlumniEventsController } from './alumni-events.controller';
import { AlumniEmploymentController } from './alumni-employment.controller';
import { AlumniService } from './alumni.service';
import { AlumniRecordsService } from './alumni-records.service';
import { AlumniEventsService } from './alumni-events.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [
    AlumniController,
    AlumniContributionsController,
    AlumniEventsController,
    AlumniEmploymentController,
  ],
  providers: [AlumniService, AlumniRecordsService, AlumniEventsService],
  exports: [AlumniService],
})
export class AlumniModule {}
