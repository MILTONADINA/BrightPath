import type { Provider, Type } from '@nestjs/common';
import { FileLifecycleController } from './file-lifecycle.controller';
import { FileScanResultController } from './file-scan-result.controller';
import { FileReservationService } from './file-reservation.service';
import { FileConfirmationService } from './file-confirmation.service';
import { FileScanResultService } from './file-scan-result.service';
import {
  FILE_OBJECT_STORE,
  SupabaseFileObjectStore,
} from './file-object-store';
import {
  FILE_SCANNER_ADAPTER,
  NoLiveFileScannerAdapter,
} from './file-scanner.adapter';

/**
 * Feature 15 files-intake registrations, spread into FilesModule by the
 * integrator (files.module.ts is shared with group g4):
 *
 *   controllers: [...existing, ...FILE_INTAKE_CONTROLLERS],
 *   providers:   [...existing, ...FILE_INTAKE_PROVIDERS],
 *   exports:     [...existing, FILE_OBJECT_STORE, FILE_SCANNER_ADAPTER],
 */
export const FILE_INTAKE_CONTROLLERS: Type<unknown>[] = [
  FileLifecycleController,
  FileScanResultController,
];

export const FILE_INTAKE_PROVIDERS: Provider[] = [
  FileReservationService,
  FileConfirmationService,
  FileScanResultService,
  SupabaseFileObjectStore,
  { provide: FILE_OBJECT_STORE, useExisting: SupabaseFileObjectStore },
  NoLiveFileScannerAdapter,
  { provide: FILE_SCANNER_ADAPTER, useExisting: NoLiveFileScannerAdapter },
];
