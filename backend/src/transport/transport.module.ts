import { Module } from '@nestjs/common';
import { TransportController } from './transport.controller';
import { TransportService } from './transport.service';
import { TransportFleetService } from './transport-fleet.service';
import { TransportRoutesService } from './transport-routes.service';
import { TransportAssignmentsService } from './transport-assignments.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [TransportController],
  providers: [
    TransportService,
    TransportFleetService,
    TransportRoutesService,
    TransportAssignmentsService,
  ],
  exports: [TransportService],
})
export class TransportModule {}
