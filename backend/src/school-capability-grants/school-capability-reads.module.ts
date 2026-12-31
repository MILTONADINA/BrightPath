import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { SchoolCapabilityReadsController } from './school-capability-reads.controller';
import { SchoolCapabilityReadsService } from './school-capability-reads.service';

/** Feature 30 FR-095 to FR-097: the lists of the named grant screen. */
@Module({
  imports: [PrismaModule],
  controllers: [SchoolCapabilityReadsController],
  providers: [SchoolCapabilityReadsService],
})
export class SchoolCapabilityReadsModule {}
