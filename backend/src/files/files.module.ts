import { Module } from '@nestjs/common';
import { FilesController } from './files.controller';
import { FilesManagementController } from './files-management.controller';
import { FilesService } from './files.service';
import { FilesStorageService } from './files-storage.service';
import { FilesUploadService } from './files-upload.service';
import { FilesCronController } from './files-cron.controller';
import { FilesProxyController } from './files-proxy.controller';
import {
  FILE_PROXY_PROFILE_SOURCE,
  disabledFileProxyProfileSource,
} from './files-proxy-stream.helper';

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
    // Feature 26 FR-010: revalidating proxy read (disabled until a release
    // profile declares the per-boundary exposure).
    FilesProxyController,
  ],
  providers: [
    FilesService,
    FilesStorageService,
    FilesUploadService,
    {
      provide: FILE_PROXY_PROFILE_SOURCE,
      useValue: disabledFileProxyProfileSource,
    },
  ],
  exports: [FilesService, FilesStorageService],
})
export class FilesModule {}
