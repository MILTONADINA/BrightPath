import { Module } from '@nestjs/common';
import { ConsentsController } from './consents.controller';
import { ConsentsService } from './consents.service';
import { PrismaService } from '../prisma/prisma.service';

@Module({
  controllers: [ConsentsController],
  providers: [ConsentsService, PrismaService],
})
export class ConsentsModule {}
