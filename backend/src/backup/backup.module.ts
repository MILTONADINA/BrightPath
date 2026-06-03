import { Module } from '@nestjs/common';
import { BackupController } from './backup.controller';
import { BackupService } from './backup.service';
import { BackupRestoreService } from './backup-restore.service';
import { BackupExportService } from './backup-export.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [BackupController],
  providers: [BackupService, BackupRestoreService, BackupExportService],
  exports: [BackupService],
})
export class BackupModule {}
