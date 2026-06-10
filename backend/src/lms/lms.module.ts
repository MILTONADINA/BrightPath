import { Module } from '@nestjs/common';
import { LmsController } from './lms.controller';
import { LmsMaterialsController } from './lms-materials.controller';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [LmsController, LmsMaterialsController],
  providers: [],
  exports: [],
})
export class LmsModule {}
