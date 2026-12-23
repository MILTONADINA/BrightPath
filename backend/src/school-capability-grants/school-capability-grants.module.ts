import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { SchoolCapabilityGrantsController } from './school-capability-grants.controller';
import { SchoolCapabilityGrantsService } from './school-capability-grants.service';

/** Feature 30 FR-086: the grant and withdrawal routes. Binds no reader port. */
@Module({
  imports: [PrismaModule],
  controllers: [SchoolCapabilityGrantsController],
  providers: [SchoolCapabilityGrantsService],
})
export class SchoolCapabilityGrantsModule {}
