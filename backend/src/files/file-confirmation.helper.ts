import type { file_records } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { FileCategory } from './dto';
import { refuseLegacyFileRoute } from './lifecycle/file-lifecycle-admission';
import { FILE_LIFECYCLE_OPERATIONS } from './lifecycle/file-lifecycle-policy';

export interface ConfirmedFileData {
  tenantId: string;
  path: string;
  requestedBy: string;
  category: FileCategory;
  resolvedMime: string;
  resolvedSize: number;
  entityType?: string;
  entityId?: string;
}

type ConfirmationClaim = Pick<
  ConfirmedFileData,
  'tenantId' | 'path' | 'requestedBy' | 'category'
>;

/**
 * Legacy confirmation, migrated onto the feature 15 lifecycle.
 *
 * The legacy flow accepted a CALLER-SUPPLIED storage path and created a
 * `file_records` row that was immediately usable — exactly the "separately
 * persisted capability or immediate usable attachment" that blocks
 * conformance even behind release containment (BP-BLUEPRINT-0064-R01-AC-001).
 * Confirmation now exists only as POST /files/reservations/{ref}/confirm
 * (`lifecycle/file-confirmation.service.ts`), whose only resulting state is
 * QUARANTINED. Both legacy entry points refuse before any storage or database
 * read, so no caller (FilesStorageService included) can register bytes here.
 */
export function preflightFileConfirmation(
  _prisma: PrismaService,
  _input: ConfirmationClaim,
): Promise<file_records | null> {
  return Promise.resolve().then(() =>
    refuseLegacyFileRoute(FILE_LIFECYCLE_OPERATIONS.LEGACY_CONFIRM),
  );
}

/** See {@link preflightFileConfirmation}: never registers a usable row. */
export function registerConfirmedFile(
  _prisma: PrismaService,
  _input: ConfirmedFileData,
): Promise<file_records> {
  return Promise.resolve().then(() =>
    refuseLegacyFileRoute(FILE_LIFECYCLE_OPERATIONS.LEGACY_CONFIRM),
  );
}
