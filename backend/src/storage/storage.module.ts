import { Module } from '@nestjs/common';
import { StorageController } from './storage.controller';
import { StorageService } from './storage.service';
import { StorageFilesService } from './storage-files.service';

/**
 * Storage Module
 *
 * Signs short-lived download URLs (StorageService) and proxies generic
 * tenant-scoped bucket/path uploads + downloads (StorageFilesService) for the
 * portal's storageApi. Presigned upload-url/confirm still live in FilesModule.
 *
 * Depends on the global PrismaModule and SupabaseModule.
 */
@Module({
  controllers: [StorageController],
  providers: [StorageService, StorageFilesService],
})
export class StorageModule {}
