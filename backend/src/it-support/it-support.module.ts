import { Module } from '@nestjs/common';
import { ItSupportController } from './it-support.controller';
import { ItSupportService } from './it-support.service';
import { PrismaService } from '../prisma/prisma.service';

@Module({
  controllers: [ItSupportController],
  providers: [ItSupportService, PrismaService],
  exports: [ItSupportService],
})
export class ItSupportModule {}
