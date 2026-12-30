import {
  applyDecorators,
  CanActivate,
  ExecutionContext,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import { ApiHeader, ApiParam, ApiResponse } from '@nestjs/swagger';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { FileCategory, isMimeTypeAllowed } from '../files/dto';
import { PrismaService } from '../prisma/prisma.service';
import { inForce } from './admissions-effective-window.helper';
import { recordAdmissionFact } from './admissions-fact.helper';
import { admissionsNotFound } from './admissions-school-scope.helper';
import {
  admissionsOperationDisabledError,
  AdmissionsEvidenceItemOperation,
  isAdmissionsEvidenceItemOperationAdmitted,
} from './admissions-release-profile';
import {
  AdmissionsEvidenceItemViewDto,
  AdmissionsEvidenceVerificationViewDto,
  AdmissionsReserveEvidenceItemDto,
  AdmissionsVerifyEvidenceItemDto,
  ADMISSIONS_EVIDENCE_MAX_BYTES,
} from './dto/evidence-item.dto';

/** Application states in which an evidence request is open for responses. */
export const EVIDENCE_OPEN_STATES: readonly string[] = [
  'SUBMITTED',
  'UNDER_REVIEW',
];

/** Lifetime of one upload capability (matches the files module reservation). */
export const EVIDENCE_UPLOAD_TTL_SECONDS = 600;

// ---------------------------------------------------------------------------
// Release gate for the file-custody-dependent operations (OWNER-FILE-001).
// ---------------------------------------------------------------------------

export const EVIDENCE_ITEM_OPERATION_KEY = 'admissionsEvidenceItemOperation';

export const AdmissionsEvidenceItemOperationTag = (
  operation: AdmissionsEvidenceItemOperation,
) => SetMetadata(EVIDENCE_ITEM_OPERATION_KEY, operation);

/**
 * Denies an evidence-item operation the active profile does not admit, with the
 * same RELEASE.OPERATION.DISABLED answer as AdmissionsReleaseGuard. A handler
 * without a tag fails closed.
 */
@Injectable()
export class AdmissionsEvidenceItemReleaseGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const operation = this.reflector.getAllAndOverride<string | undefined>(
      EVIDENCE_ITEM_OPERATION_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (operation && isAdmissionsEvidenceItemOperationAdmitted(operation)) {
      return true;
    }
    throw admissionsOperationDisabledError(
      'BP-APPLICATION-EVIDENCE-REQUEST-001',
    );
  }
}

// ---------------------------------------------------------------------------
// Private file custody port. The admissions code never talks to storage itself.
// ---------------------------------------------------------------------------

export const ADMISSIONS_EVIDENCE_CUSTODY = Symbol(
  'ADMISSIONS_EVIDENCE_CUSTODY',
);

/** What custody reports about a stored object; never its bytes. */
export interface EvidenceCustodyObject {
  fileRef: string;
  mimeType: string;
  sizeBytes: number;
  scanState: 'CLEAN' | 'PENDING' | 'INFECTED';
}

export interface AdmissionsEvidenceCustodyPort {
  /** Mint a one-purpose, short-lived upload capability for exactly `path`. */
  issueUploadCapability(input: {
    tenantId: string;
    path: string;
    mimeType: string;
    sizeBytes: number;
    expiresInSeconds: number;
  }): Promise<{ uploadUrl: string }>;
  /** Report the object stored at `path`, or null when nothing arrived. */
  inspectStoredObject(input: {
    tenantId: string;
    path: string;
  }): Promise<EvidenceCustodyObject | null>;
}

/**
 * Default binding. File custody (private bucket, scanning, signed URLs) is off in
 * V1 (OWNER-FILE-001), so every custody call is refused as a disabled operation.
 */
export class NoAdmissionsEvidenceCustody implements AdmissionsEvidenceCustodyPort {
  issueUploadCapability(): Promise<{ uploadUrl: string }> {
    return Promise.reject(
      admissionsOperationDisabledError('BP-APPLICATION-EVIDENCE-REQUEST-001'),
    );
  }

  inspectStoredObject(): Promise<EvidenceCustodyObject | null> {
    return Promise.reject(
      admissionsOperationDisabledError('BP-APPLICATION-EVIDENCE-REQUEST-001'),
    );
  }
}

/**
 * Server-issued custody path. It names only scope ids and a server UUID, never a
 * client file name, applicant identity or evidence content.
 */
export function evidenceCustodyPath(
  tenantId: string,
  organizationId: string,
  requestId: string,
  objectId: string,
): string {
  return `admissions-evidence/${tenantId}/${organizationId}/${requestId}/${objectId}`;
}

/** Refuse a declared file outside the document type and size limits. */
export function assertEvidenceFileAllowed(
  mimeType: string,
  size: number,
): void {
  if (!isMimeTypeAllowed(mimeType, FileCategory.DOCUMENT)) {
    throw new DomainException(
      ErrorCode.FILE_TYPE_NOT_ALLOWED,
      'This file type is not accepted for admissions evidence.',
    );
  }
  if (size > ADMISSIONS_EVIDENCE_MAX_BYTES) {
    throw new DomainException(
      ErrorCode.FILE_SIZE_EXCEEDED,
      'The file is larger than the admissions evidence limit.',
    );
  }
}

/** Receipt needs the reserved object, matching its declaration, scanned clean. */
export function assertReceivable(
  stored: EvidenceCustodyObject | null,
  item: { declared_mime_type: string; declared_size_bytes: bigint | number },
): asserts stored is EvidenceCustodyObject {
  const ok =
    !!stored &&
    stored.scanState === 'CLEAN' &&
    stored.mimeType === item.declared_mime_type &&
    BigInt(stored.sizeBytes) === BigInt(item.declared_size_bytes);
  if (!ok) {
    throw new DomainException(
      ErrorCode.ADMISSIONS_EVIDENCE_ITEM_NOT_RECEIVABLE,
      'The reserved evidence has not arrived in custody in an acceptable form.',
    );
  }
}

export function evidenceItemStateConflict(message: string): DomainException {
  return new DomainException(
    ErrorCode.ADMISSIONS_EVIDENCE_ITEM_STATE_CONFLICT,
    message,
  );
}

export function intentReused(): DomainException {
  return new DomainException(
    ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    'This intent was already used for a different evidence operation.',
  );
}

// ---------------------------------------------------------------------------
// Views: closed allowlists. No custody path, file ref or actor id leaves here.
// ---------------------------------------------------------------------------

export interface StoredEvidenceItem {
  id: string;
  tenant_id: string;
  organization_id: string;
  application_id: string;
  evidence_request_id: string;
  purpose: string;
  item_version: number;
  custody_path: string;
  declared_mime_type: string;
  declared_size_bytes: bigint | number;
  receipt_state: string;
  reservation_expires_at: Date;
  received_at: Date | null;
  receipt_intent_id: string | null;
  intent_id: string;
  created_at: Date;
}

export function toEvidenceItemView(
  row: StoredEvidenceItem,
): AdmissionsEvidenceItemViewDto {
  return {
    id: row.id,
    application_id: row.application_id,
    evidence_request_id: row.evidence_request_id,
    purpose: row.purpose,
    item_version: row.item_version,
    receipt_state: row.receipt_state,
    reservation_expires_at: row.reservation_expires_at,
    received_at: row.received_at ?? null,
    intent_id: row.intent_id,
    created_at: row.created_at,
  };
}

export function toEvidenceVerificationView(row: {
  id: string;
  evidence_item_id: string;
  verification_version: number;
  verification_state: string;
  intent_id: string;
  created_at: Date;
}): AdmissionsEvidenceVerificationViewDto {
  return {
    id: row.id,
    evidence_item_id: row.evidence_item_id,
    verification_version: row.verification_version,
    verification_state: row.verification_state,
    intent_id: row.intent_id,
    created_at: row.created_at,
  };
}

// ---------------------------------------------------------------------------
// Shared Swagger decorators for the three evidence-item routes.
// ---------------------------------------------------------------------------

export function EvidenceItemRouteDocs(
  conflicts: string,
  unprocessable?: string,
) {
  const extra = unprocessable
    ? [ApiResponse({ status: 422, description: unprocessable })]
    : [];
  return applyDecorators(
    ...extra,
    ApiParam({ name: 'id', description: 'Application id', format: 'uuid' }),
    ApiHeader({
      name: 'Idempotency-Key',
      required: true,
      description: 'Stable key for replaying this operation',
    }),
    ApiResponse({
      status: 400,
      description: 'IDEMPOTENCY_KEY_REQUIRED or body validation failure',
    }),
    ApiResponse({
      status: 404,
      description:
        'RELEASE.OPERATION.DISABLED (profile or file custody off) or RESOURCE.NOT_FOUND (unknown or out-of-scope resource)',
    }),
    ApiResponse({ status: 409, description: conflicts }),
  );
}

// ---------------------------------------------------------------------------
// Scoped reads. Every query predicates tenant, school leaf and application.
// ---------------------------------------------------------------------------

export interface EvidenceItemScope {
  tenantId: string;
  organizationId: string;
  applicationId: string;
}

type Reader = Pick<
  PrismaService,
  | 'admission_applications'
  | 'admission_policy_versions'
  | 'admission_evidence_requests'
  | 'admission_evidence_items'
  | 'admission_evidence_verifications'
>;
type Tx = Prisma.TransactionClient;

const NOT_FOUND = 'Evidence not found.';

export function scopedWhere(at: EvidenceItemScope) {
  return {
    tenant_id: at.tenantId,
    organization_id: at.organizationId,
    application_id: at.applicationId,
  };
}

async function assertApplicationOpen(
  prisma: Reader,
  at: EvidenceItemScope,
): Promise<void> {
  const application = await prisma.admission_applications.findFirst({
    where: {
      id: at.applicationId,
      tenant_id: at.tenantId,
      organization_id: at.organizationId,
    },
    select: { id: true, state: true },
  });
  if (!application) throw admissionsNotFound(NOT_FOUND);
  if (!EVIDENCE_OPEN_STATES.includes(application.state)) {
    throw new DomainException(
      ErrorCode.ADMISSIONS_APPLICATION_STATE_CONFLICT,
      'The application no longer accepts evidence.',
    );
  }
}

/**
 * The open request a response answers. Its purpose must still be inside the
 * newest approved EVIDENCE_CRITERIA version: a response never widens collection.
 */
export async function loadOpenRequest(
  prisma: Reader,
  at: EvidenceItemScope,
  requestId: string,
): Promise<{ id: string; purpose: string }> {
  await assertApplicationOpen(prisma, at);
  const request = await prisma.admission_evidence_requests.findFirst({
    where: { id: requestId, ...scopedWhere(at) },
    select: { id: true, purpose: true },
  });
  if (!request) throw admissionsNotFound(NOT_FOUND);
  const policy = inForce(
    await prisma.admission_policy_versions.findFirst({
      where: {
        tenant_id: at.tenantId,
        organization_id: at.organizationId,
        policy_kind: 'EVIDENCE_CRITERIA',
      },
      orderBy: { version: 'desc' },
    }),
  );
  if (!policy) {
    throw new DomainException(
      ErrorCode.ADMISSIONS_POLICY_NOT_CONFIGURED,
      'No approved admissions criteria are configured for this school.',
    );
  }
  if (!policy.allowed_evidence_purposes.includes(request.purpose)) {
    throw new DomainException(
      ErrorCode.ADMISSIONS_EVIDENCE_OUTSIDE_CRITERIA,
      'This evidence is outside the approved admissions criteria.',
    );
  }
  return request;
}

/** One item in scope; an unknown or foreign item is the plain not-found answer. */
export async function loadScopedItem(
  prisma: Reader,
  at: EvidenceItemScope,
  itemId: string,
  options: { requireOpen: boolean },
): Promise<StoredEvidenceItem> {
  if (options.requireOpen) await assertApplicationOpen(prisma, at);
  const item = await prisma.admission_evidence_items.findFirst({
    where: { id: itemId, ...scopedWhere(at) },
  });
  if (!item) throw admissionsNotFound(NOT_FOUND);
  return item;
}

export function assertReservationLive(item: StoredEvidenceItem): void {
  if (item.receipt_state !== 'RESERVED') {
    throw evidenceItemStateConflict('This evidence item was already received.');
  }
  if (item.reservation_expires_at.getTime() <= Date.now()) {
    throw new DomainException(
      ErrorCode.ADMISSIONS_EVIDENCE_ITEM_RESERVATION_EXPIRED,
      'The upload reservation expired; reserve the item again.',
    );
  }
}

export async function nextItemVersion(
  tx: Tx,
  at: EvidenceItemScope,
  requestId: string,
): Promise<number> {
  const latest = await tx.admission_evidence_items.findFirst({
    where: { ...scopedWhere(at), evidence_request_id: requestId },
    orderBy: { item_version: 'desc' },
    select: { item_version: true },
  });
  return (latest?.item_version ?? 0) + 1;
}

export async function nextVerificationVersion(
  tx: Tx,
  at: EvidenceItemScope,
  itemId: string,
): Promise<number> {
  const latest = await tx.admission_evidence_verifications.findFirst({
    where: { ...scopedWhere(at), evidence_item_id: itemId },
    orderBy: { verification_version: 'desc' },
    select: { verification_version: true },
  });
  return (latest?.verification_version ?? 0) + 1;
}

// ---------------------------------------------------------------------------
// Replays (ZERO_OR_ONE per intent). Same intent + same request -> the committed
// result; same intent + different request -> IDEMPOTENCY_KEY_REUSED.
// ---------------------------------------------------------------------------

export async function reserveReplay(
  prisma: Reader,
  at: EvidenceItemScope,
  requestId: string,
  dto: AdmissionsReserveEvidenceItemDto,
): Promise<AdmissionsEvidenceItemViewDto | null> {
  const row = await prisma.admission_evidence_items.findFirst({
    where: { tenant_id: at.tenantId, intent_id: dto.intent_id },
  });
  if (!row) return null;
  const same =
    row.organization_id === at.organizationId &&
    row.application_id === at.applicationId &&
    row.evidence_request_id === requestId &&
    row.declared_mime_type === dto.mime_type &&
    BigInt(row.declared_size_bytes) === BigInt(dto.size_bytes);
  if (!same) throw intentReused();
  return toEvidenceItemView(row);
}

export async function receiptReplay(
  prisma: Reader,
  at: EvidenceItemScope,
  itemId: string,
  intentId: string,
): Promise<AdmissionsEvidenceItemViewDto | null> {
  const row = await prisma.admission_evidence_items.findFirst({
    where: { tenant_id: at.tenantId, receipt_intent_id: intentId },
  });
  if (!row) return null;
  const same =
    row.id === itemId &&
    row.organization_id === at.organizationId &&
    row.application_id === at.applicationId;
  if (!same) throw intentReused();
  return toEvidenceItemView(row);
}

export async function verifyReplay(
  prisma: Reader,
  at: EvidenceItemScope,
  itemId: string,
  dto: AdmissionsVerifyEvidenceItemDto,
): Promise<AdmissionsEvidenceVerificationViewDto | null> {
  const row = await prisma.admission_evidence_verifications.findFirst({
    where: { tenant_id: at.tenantId, intent_id: dto.intent_id },
  });
  if (!row) return null;
  const same =
    row.evidence_item_id === itemId &&
    row.organization_id === at.organizationId &&
    row.application_id === at.applicationId &&
    row.verification_state === dto.verification_state;
  if (!same) throw intentReused();
  return toEvidenceVerificationView(row);
}

// ---------------------------------------------------------------------------
// Audit/outbox fact. `changes` carries state names and version numbers only.
// ---------------------------------------------------------------------------

export type EvidenceItemEvent =
  | 'ADMISSION_EVIDENCE_ITEM_RESERVED'
  | 'ADMISSION_EVIDENCE_ITEM_RECEIVED'
  | 'ADMISSION_EVIDENCE_ITEM_VERIFIED';

export function recordEvidenceItemFact(
  tx: Tx,
  audit: AuditService,
  at: EvidenceItemScope,
  actorId: string,
  resourceId: string,
  event: EvidenceItemEvent,
  changes: Record<string, string | number>,
): Promise<void> {
  return recordAdmissionFact(
    tx,
    audit,
    {
      tenantId: at.tenantId,
      userId: actorId,
      action:
        event === 'ADMISSION_EVIDENCE_ITEM_RECEIVED' ? 'UPDATE' : 'CREATE',
      resourceType:
        event === 'ADMISSION_EVIDENCE_ITEM_VERIFIED'
          ? 'AdmissionEvidenceVerification'
          : 'AdmissionEvidenceItem',
      resourceId,
      schoolId: at.organizationId,
      changes,
    },
    event,
  );
}

/** Insert data for one RESERVED item; the custody path is server-issued. */
export function reservedItemData(
  at: EvidenceItemScope,
  request: { id: string; purpose: string },
  dto: AdmissionsReserveEvidenceItemDto,
  actorId: string,
  itemVersion: number,
) {
  return {
    ...scopedWhere(at),
    evidence_request_id: request.id,
    purpose: request.purpose,
    item_version: itemVersion,
    custody_path: evidenceCustodyPath(
      at.tenantId,
      at.organizationId,
      request.id,
      randomUUID(),
    ),
    declared_mime_type: dto.mime_type,
    declared_size_bytes: BigInt(dto.size_bytes),
    receipt_state: 'RESERVED',
    reservation_expires_at: new Date(
      Date.now() + EVIDENCE_UPLOAD_TTL_SECONDS * 1000,
    ),
    intent_id: dto.intent_id,
    reserved_by: actorId,
  };
}

// ---------------------------------------------------------------------------
// Transaction bodies. Each runs inside the caller's $transaction.
// ---------------------------------------------------------------------------

export async function commitReservation(
  tx: Tx,
  audit: AuditService,
  at: EvidenceItemScope,
  request: { id: string; purpose: string },
  dto: AdmissionsReserveEvidenceItemDto,
  actorId: string,
) {
  const version = await nextItemVersion(tx, at, request.id);
  const created = await tx.admission_evidence_items.create({
    data: reservedItemData(at, request, dto, actorId, version),
  });
  await recordEvidenceItemFact(
    tx,
    audit,
    at,
    actorId,
    created.id,
    'ADMISSION_EVIDENCE_ITEM_RESERVED',
    {
      purpose: created.purpose,
      item_version: created.item_version,
      receipt_state: 'RESERVED',
    },
  );
  return created;
}

/**
 * Compare-and-set RESERVED -> RECEIVED: one receipt per item. Receipt writes no
 * verification fact; verification stays a separate transition.
 */
export async function commitReceipt(
  tx: Tx,
  audit: AuditService,
  at: EvidenceItemScope,
  item: StoredEvidenceItem,
  stored: EvidenceCustodyObject,
  intentId: string,
  actorId: string,
): Promise<AdmissionsEvidenceItemViewDto> {
  const receivedAt = new Date();
  const claim = await tx.admission_evidence_items.updateMany({
    where: { ...scopedWhere(at), id: item.id, receipt_state: 'RESERVED' },
    data: {
      receipt_state: 'RECEIVED',
      received_at: receivedAt,
      received_by: actorId,
      custody_file_ref: stored.fileRef,
      receipt_intent_id: intentId,
    },
  });
  if (claim.count !== 1) {
    throw evidenceItemStateConflict('This evidence item was already received.');
  }
  await recordEvidenceItemFact(
    tx,
    audit,
    at,
    actorId,
    item.id,
    'ADMISSION_EVIDENCE_ITEM_RECEIVED',
    { item_version: item.item_version, receipt_state: 'RECEIVED' },
  );
  return toEvidenceItemView({
    ...item,
    receipt_state: 'RECEIVED',
    received_at: receivedAt,
  });
}

/** Append the next verification version for a RECEIVED item. */
export async function commitVerification(
  tx: Tx,
  audit: AuditService,
  at: EvidenceItemScope,
  item: StoredEvidenceItem,
  dto: AdmissionsVerifyEvidenceItemDto,
  actorId: string,
): Promise<AdmissionsEvidenceVerificationViewDto> {
  const row = await tx.admission_evidence_verifications.create({
    data: {
      ...scopedWhere(at),
      evidence_item_id: item.id,
      verification_version: await nextVerificationVersion(tx, at, item.id),
      verification_state: dto.verification_state,
      verified_by: actorId,
      intent_id: dto.intent_id,
    },
  });
  await recordEvidenceItemFact(
    tx,
    audit,
    at,
    actorId,
    row.id,
    'ADMISSION_EVIDENCE_ITEM_VERIFIED',
    {
      item_version: item.item_version,
      verification_version: row.verification_version,
      verification_state: row.verification_state,
    },
  );
  return toEvidenceVerificationView(row);
}
