import { Module } from '@nestjs/common';
import {
  DENY_ALL_FILES_USE_GRANTS,
  FILES_USE_GRANT_SOURCE,
  FILES_USE_OPERATION_PROFILE,
  FILES_USE_PROFILE_OWNER_FILE_001,
} from '../../common/capabilities/durable-process-files-use.capabilities';
import {
  FILES_READ_MODE_POLICY,
  FILES_RECORD_RESOLVERS,
  PROXY_ONLY_READ_MODE_POLICY,
} from './files-use-policy';
import {
  FILES_READ_STORAGE,
  SupabaseFileReadStorage,
} from './files-read-storage.adapter';
import { FilesUseProfileGuard } from './files-use-profile.guard';
import { FilesAttachService } from './files-attach.service';
import { FilesReadService } from './files-read.service';
import { FilesCleanupService } from './files-cleanup.service';
import { FilesUsageController } from './files-usage.controller';
import { FilesCleanupController } from './files-cleanup.controller';

/**
 * Feature 15 files-use: attach (FR-006), read (FR-010), cleanup (FR-008).
 *
 * Shipped defaults are the release-1 posture: every operation disabled
 * (OWNER-FILE-001), no capability granted (OWNER-GRANT-001), no record type
 * accepting files, PROXY reads only. Enabling any of them is a profile
 * increment that overrides the matching provider, never an env switch.
 *
 * PrismaModule and SupabaseModule are global. FilesModule imports this module
 * so the legacy FilesManagementController/FilesCronController routes delegate
 * to the same services (no parallel second file API).
 */
@Module({
  controllers: [FilesUsageController, FilesCleanupController],
  providers: [
    {
      provide: FILES_USE_OPERATION_PROFILE,
      useValue: FILES_USE_PROFILE_OWNER_FILE_001,
    },
    { provide: FILES_USE_GRANT_SOURCE, useValue: DENY_ALL_FILES_USE_GRANTS },
    { provide: FILES_RECORD_RESOLVERS, useValue: [] },
    { provide: FILES_READ_MODE_POLICY, useValue: PROXY_ONLY_READ_MODE_POLICY },
    { provide: FILES_READ_STORAGE, useClass: SupabaseFileReadStorage },
    FilesUseProfileGuard,
    FilesAttachService,
    FilesReadService,
    FilesCleanupService,
  ],
  exports: [
    FILES_USE_OPERATION_PROFILE,
    FilesUseProfileGuard,
    FilesReadService,
    FilesCleanupService,
  ],
})
export class FilesUsageModule {}
