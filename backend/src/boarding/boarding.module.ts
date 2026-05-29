import { Module } from '@nestjs/common';
import { BoardingController } from './boarding.controller';
import { BoardingRoomsController } from './boarding-rooms.controller';
import { BoardingExeatMessController } from './boarding-exeat-mess.controller';
import { BoardingMessController } from './boarding-mess.controller';
import { BoardingAllocationsController } from './boarding-allocations.controller';
import { BoardingService } from './boarding.service';
import { BoardingRoomsService } from './boarding-rooms.service';
import { BoardingAllocationsService } from './boarding-allocations.service';
import { BoardingExeatService } from './boarding-exeat.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [
    BoardingController,
    BoardingRoomsController,
    BoardingExeatMessController,
    BoardingMessController,
    BoardingAllocationsController,
  ],
  providers: [
    BoardingService,
    BoardingRoomsService,
    BoardingAllocationsService,
    BoardingExeatService,
  ],
  exports: [BoardingService],
})
export class BoardingModule {}
