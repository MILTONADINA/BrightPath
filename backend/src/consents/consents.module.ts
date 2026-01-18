import { Module } from '@nestjs/common';
import { ConsentsController } from './consents.controller';
import { PrismaService } from '../prisma/prisma.service';

@Module({
  controllers: [ConsentsController],
  providers: [PrismaService],
})
export class ConsentsModule {}
