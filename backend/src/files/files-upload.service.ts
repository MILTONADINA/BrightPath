import { Injectable } from '@nestjs/common';
import { RequestUploadUrlDto } from './dto';
import { refuseLegacyFileRoute } from './lifecycle/file-lifecycle-admission';
import { FILE_LIFECYCLE_OPERATIONS } from './lifecycle/file-lifecycle-policy';

/**
 * FilesUploadService — legacy presigned-upload-URL issuance, migrated onto the
 * feature 15 durable reservation contract (current-state delta item 2: no
 * parallel second file API).
 *
 * The legacy path minted a writable signed URL into the PUBLIC `uploads`
 * bucket for a caller-described file and let confirmation register it as an
 * immediately usable record. That shape cannot satisfy FR-007/FR-009/FR-011
 * (no intent, no school scope, no checksum, no quarantine), so it never issues
 * authority again. Every caller is answered by the lifecycle admission check:
 * RELEASE.OPERATION.DISABLED while OWNER-FILE-001 holds, otherwise
 * FILE.LIFECYCLE.REQUIRED pointing at POST /files/reservations.
 */
@Injectable()
export class FilesUploadService {
  requestUploadUrl(
    _dto: RequestUploadUrlDto,
    _tenantId: string,
    _userId: string,
  ): Promise<{ uploadUrl: string; path: string; expiresIn: number }> {
    return Promise.resolve().then(() =>
      refuseLegacyFileRoute(FILE_LIFECYCLE_OPERATIONS.LEGACY_UPLOAD_URL),
    );
  }
}
