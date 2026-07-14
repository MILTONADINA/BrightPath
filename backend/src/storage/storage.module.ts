import { Module } from '@nestjs/common';
import { StorageController } from './storage.controller';
import { StorageService } from './storage.service';

/**
 * Storage Module
 *
 * Mints short-lived signed download URLs for tenant-entitled storage objects
 * (used by the portal Resource Library). Uploads/confirmation live in the
 * presigned-URL FilesModule; this module only signs reads.
 *
 * Depends on the global PrismaModule and SupabaseModule.
 */
@Module({
  controllers: [StorageController],
  providers: [StorageService],
})
export class StorageModule {}
