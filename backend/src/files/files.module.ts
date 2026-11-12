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
import { ApiFileIssuanceController } from './api-file-issuance.controller';
import { FileLifecycleReadController } from './file-lifecycle-read.controller';
// Feature 54's port token is a distinct symbol from feature 15's lifecycle store.
import { FILE_OBJECT_STORE as FILE_OBJECT_PORT } from './file-object-store.port';
import { SupabaseFileObjectStoreAdapter } from './supabase-file-object-store.adapter';
import { FILE_SCANNER, UnconfiguredFileScanner } from './file-scanner.port';
import { FileReservationService } from './file-reservation.service';
import { FileQuarantineConfirmService } from './file-quarantine-confirm.service';
import { FilePromotionService } from './file-promotion.service';
import { FileScanAttachService } from './file-scan-attach.service';
import { FilePromotedReadService } from './file-promoted-read.service';
import { FileIssuanceAdmissionGuard } from './file-issuance-admission.guard';
import { DOCUMENT_PRODUCERS, ISSUER_KEYRING, UnconfiguredIssuerKeyring } from './issued-document.ports';
import { IssuedDocumentRequestService } from './issued-document-request.service';
import { IssuedDocumentGenerationService } from './issued-document-generation.service';
import { IssuedDocumentIssueService } from './issued-document-issue.service';
import { IssuedDocumentReadService } from './issued-document-read.service';
import { IssuedDocumentsController } from './issued-documents.controller';
import { IssuedDocumentsReadController } from './issued-documents-read.controller';
import { FileLifecycleController } from './file-lifecycle.controller';
import { FileLifecycleService } from './file-lifecycle.service';
import { ProviderCustodyAdmissionGuard } from '../integrations/provider-custody-admission.guard';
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
 * Feature 54 adds the private lifecycle (reserve, confirm into quarantine,
 * promote, scan, attach, promoted read); no lifecycle operation is admitted
 * in release 1.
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
    ApiFileIssuanceController,
    FileLifecycleReadController,
    IssuedDocumentsController,
    IssuedDocumentsReadController,
    // Feature 73 quarantine lifecycle (disabled: files.quarantine_lifecycle).
    FileLifecycleController,
    // Feature 26 FR-010: revalidating proxy read (disabled until a release
    // profile declares the per-boundary exposure).
    FilesProxyController,
  ],
  providers: [
    FilesService,
    FilesStorageService,
    FilesUploadService,
    ...FILE_INTAKE_PROVIDERS,
    { provide: FILE_OBJECT_PORT, useClass: SupabaseFileObjectStoreAdapter },
    { provide: FILE_SCANNER, useClass: UnconfiguredFileScanner },
    FileReservationService,
    FileQuarantineConfirmService,
    FilePromotionService,
    FileScanAttachService,
    FilePromotedReadService,
    FileIssuanceAdmissionGuard,
    // No producer is registered and no issuer key is configured in release 1
    // (OWNER-EXPORT-001): every purpose is refused, issuance needs a key.
    { provide: DOCUMENT_PRODUCERS, useValue: [] },
    { provide: ISSUER_KEYRING, useClass: UnconfiguredIssuerKeyring },
    IssuedDocumentRequestService,
    IssuedDocumentGenerationService,
    IssuedDocumentIssueService,
    IssuedDocumentReadService,
    FileLifecycleService,
    ProviderCustodyAdmissionGuard,
    {
      provide: FILE_PROXY_PROFILE_SOURCE,
      useValue: disabledFileProxyProfileSource,
    },
  ],
  exports: [
    FilesService,
    FilesStorageService,
    FILE_OBJECT_STORE,
    FILE_SCANNER_ADAPTER,
    FILE_OBJECT_PORT,
  ],
})
export class FilesModule {}
