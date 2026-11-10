import { Module } from '@nestjs/common';
import { FilesController } from './files.controller';
import { FilesManagementController } from './files-management.controller';
import { FilesService } from './files.service';
import { FilesStorageService } from './files-storage.service';
import { FilesUploadService } from './files-upload.service';
import { FilesCronController } from './files-cron.controller';
import { FileLifecycleController } from './file-lifecycle.controller';
import { FileLifecycleService } from './file-lifecycle.service';
import { ProviderCustodyAdmissionGuard } from '../integrations/provider-custody-admission.guard';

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
    // Feature 73 quarantine lifecycle (disabled: files.quarantine_lifecycle).
    FileLifecycleController,
  ],
  providers: [
    FilesService,
    FilesStorageService,
    FilesUploadService,
    FileLifecycleService,
    ProviderCustodyAdmissionGuard,
  ],
  exports: [FilesService, FilesStorageService],
})
export class FilesModule {}
