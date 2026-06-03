import { Module } from '@nestjs/common';
import { FilesController } from './files.controller';
import { FilesManagementController } from './files-management.controller';
import { FilesService } from './files.service';
import { FilesStorageService } from './files-storage.service';
import { FilesUploadService } from './files-upload.service';

/**
 * Files Module
 *
 * Handles file uploads via presigned URLs (Supabase Storage),
 * upload confirmation, metadata retrieval, and soft-deletion.
 *
 * Depends on SupabaseModule (global) for storage access.
 */
@Module({
  controllers: [FilesController, FilesManagementController],
  providers: [FilesService, FilesStorageService, FilesUploadService],
  exports: [FilesService],
})
export class FilesModule {}
