import { Module } from '@nestjs/common';
import { TvetController } from './tvet.controller';
import { TvetService } from './tvet.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [TvetController],
  providers: [TvetService],
  exports: [TvetService],
})
export class TvetModule {}

