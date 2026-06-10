import { Module } from '@nestjs/common';
import { SecurityOpsController } from './security-ops.controller';
import { SecurityRoundsService } from './security-rounds.service';
import { SecurityIncidentsService } from './security-incidents.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [SecurityOpsController],
  providers: [SecurityRoundsService, SecurityIncidentsService],
  exports: [SecurityRoundsService, SecurityIncidentsService],
})
export class SecurityOpsModule {}
