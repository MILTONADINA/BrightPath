import type { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import {
  FileIssuanceAttachDto,
  FileIssuanceConfirmDto,
  FileIssuanceReserveDto,
  FileIssuanceSchoolScopeDto,
} from './dto/api-file-issuance.dto';
import { resolveFileLifecycleScope } from './api-file-issuance.helper';
import { FileReservationService } from './file-reservation.service';
import { FileQuarantineConfirmService } from './file-quarantine-confirm.service';
import { FilePromotionService } from './file-promotion.service';
import { FileScanAttachService } from './file-scan-attach.service';
import { requireProviderCustodyIdempotencyKey } from '../integrations/provider-custody-idempotency.helper';

/**
 * Private file lifecycle (FR-003): reserve -> transfer -> confirm into
 * quarantine -> promote -> scan -> attach. Each step is a separate capability
 * and a separate catalogue operation; none is admitted in release 1, so every
 * route answers RELEASE.OPERATION.DISABLED until a profile admits it.
 */
/** Route bodies of ApiFileIssuanceController; dependencies are passed in. */
export async function reserveFile(
  prisma: PrismaService,
  reservations: FileReservationService,
  dto: FileIssuanceReserveDto,
  req: Request,
) {
  const scope = await resolveFileLifecycleScope(
    prisma,
    req,
    dto.organization_id,
  );
  return reservations.reserve(scope, {
    category: dto.category,
    fileName: dto.file_name,
    mimeType: dto.mime_type,
    sizeBytes: dto.size_bytes,
    intentId: dto.intent_id,
  });
}

export async function confirmFile(
  prisma: PrismaService,
  confirmation: FileQuarantineConfirmService,
  id: string,
  dto: FileIssuanceConfirmDto,
  req: Request,
) {
  const scope = await resolveFileLifecycleScope(
    prisma,
    req,
    dto.organization_id,
  );
  return confirmation.confirmIntoQuarantine(scope, id);
}

export async function promoteFile(
  prisma: PrismaService,
  promotion: FilePromotionService,
  id: string,
  dto: FileIssuanceSchoolScopeDto,
  req: Request,
  key?: string,
) {
  requireProviderCustodyIdempotencyKey(key);
  const scope = await resolveFileLifecycleScope(
    prisma,
    req,
    dto.organization_id,
  );
  return promotion.promote(scope, id);
}

export async function scanFile(
  prisma: PrismaService,
  scanAttach: FileScanAttachService,
  id: string,
  dto: FileIssuanceSchoolScopeDto,
  req: Request,
) {
  const scope = await resolveFileLifecycleScope(
    prisma,
    req,
    dto.organization_id,
  );
  return scanAttach.scan(scope, id);
}

export async function attachFile(
  prisma: PrismaService,
  scanAttach: FileScanAttachService,
  id: string,
  dto: FileIssuanceAttachDto,
  req: Request,
  key?: string,
) {
  requireProviderCustodyIdempotencyKey(key);
  const scope = await resolveFileLifecycleScope(
    prisma,
    req,
    dto.organization_id,
  );
  return scanAttach.attach(scope, id, {
    entityType: dto.entity_type,
    entityId: dto.entity_id,
  });
}
