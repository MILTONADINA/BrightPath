import { Module } from '@nestjs/common';
import { BackupController } from './backup.controller';
import { BackupService } from './backup.service';
import { BackupRestoreService } from './backup-restore.service';
import { BackupExportService } from './backup-export.service';
import { PrismaModule } from '../prisma/prisma.module';
import {
  PROVIDER_EFFECT_LOOKUP,
  UnconfiguredProviderEffectLookup,
} from './backup-restore-reconcile.helper';

@Module({
  imports: [PrismaModule],
  controllers: [BackupController],
  providers: [
    BackupService,
    BackupRestoreService,
    BackupExportService,
    // Feature 81 FR-001: no live provider adapter; the sandbox lookup keeps
    // every post-restore effect INDETERMINATE and can never re-send one.
    {
      provide: PROVIDER_EFFECT_LOOKUP,
      useClass: UnconfiguredProviderEffectLookup,
    },
  ],
  exports: [BackupService],
})
export class BackupModule {}
