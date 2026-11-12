import { Module } from '@nestjs/common';
import { FilesController } from './files.controller';
import { FilesManagementController } from './files-management.controller';
import { FilesService } from './files.service';
import { FilesStorageService } from './files-storage.service';
import { FilesUploadService } from './files-upload.service';
import { FilesCronController } from './files-cron.controller';
import {
  FILE_INTAKE_CONTROLLERS,
  FILE_INTAKE_PROVIDERS,
} from './lifecycle/file-lifecycle-intake.providers';
import { FILE_OBJECT_STORE } from './lifecycle/file-object-store';
import { FILE_SCANNER_ADAPTER } from './lifecycle/file-scanner.adapter';
import { FilesUsageModule } from './usage/files-usage.module';

/**
 * Files Module
 *
 * Handles file uploads via presigned URLs (Supabase Storage),
 * upload confirmation, metadata retrieval, and soft-deletion.
 *
 * Depends on SupabaseModule (global) for storage access.
 */
@Module({
  // Feature 15 files-use: attach / read / cleanup services and routes.
  imports: [FilesUsageModule],
  controllers: [
    FilesController,
    FilesManagementController,
    // Vercel Cron -> storage byte purge (the GC job the delete path promised).
    FilesCronController,
    // Feature 15 file intake: reserve / reacquire / confirm / scan-result.
    ...FILE_INTAKE_CONTROLLERS,
  ],
  providers: [FilesService, FilesStorageService, FilesUploadService, ...FILE_INTAKE_PROVIDERS],
  exports: [FilesService, FilesStorageService, FILE_OBJECT_STORE, FILE_SCANNER_ADAPTER],
})
export class FilesModule {}
