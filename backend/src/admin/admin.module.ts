import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { DataImportLogController } from './data-import-log.controller';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [AdminController, DataImportLogController],
})
export class AdminModule {}
