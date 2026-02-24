import { Module } from '@nestjs/common';
import { LmsController } from './lms.controller';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [LmsController],
  providers: [],
  exports: [],
})
export class LmsModule {}
