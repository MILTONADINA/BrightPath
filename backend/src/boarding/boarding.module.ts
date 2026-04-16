import { Module } from '@nestjs/common';
import { BoardingController } from './boarding.controller';
import { BoardingService } from './boarding.service';
import { BoardingRoomsService } from './boarding-rooms.service';
import { BoardingExeatService } from './boarding-exeat.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [BoardingController],
  providers: [BoardingService, BoardingRoomsService, BoardingExeatService],
  exports: [BoardingService],
})
export class BoardingModule {}
