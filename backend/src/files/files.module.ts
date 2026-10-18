import { Module } from '@nestjs/common';
import { FilesController } from './files.controller';
import { FilesManagementController } from './files-management.controller';
import { FilesService } from './files.service';
import { FilesStorageService } from './files-storage.service';
import { FilesUploadService } from './files-upload.service';
import { FilesScanService } from './files-scan.service';
import { FilesCronController } from './files-cron.controller';

/**
 * Files Module
 *
 * Handles file uploads via presigned URLs (Supabase Storage),
 * upload confirmation, metadata retrieval, and soft-deletion.
 *
 * Depends on SupabaseModule (global) for storage access.
 */
@Module({
  controllers: [
    FilesController,
    FilesManagementController,
    // Vercel Cron -> storage byte purge (the GC job the delete path promised).
    FilesCronController,
  ],
  providers: [
    FilesService,
    FilesStorageService,
    FilesUploadService,
    FilesScanService,
  ],
  exports: [FilesService, FilesStorageService, FilesScanService],
})
export class FilesModule {}
