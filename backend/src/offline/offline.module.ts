import { Module } from '@nestjs/common';
import { OfflineController } from './offline.controller';
import { OfflinePacksService } from './offline-packs.service';
import { PrismaService } from '../prisma/prisma.service';

@Module({
  controllers: [OfflineController],
  providers: [OfflinePacksService, PrismaService],
})
export class OfflineModule {}
