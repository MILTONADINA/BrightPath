import { Inject, Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { AdmissionsCapability } from '../common/capabilities/admissions.capabilities';
import { PrismaService } from '../prisma/prisma.service';
import { AdmissionsSchoolScope } from './admissions-school-scope.helper';
import { isUniqueViolation } from './admissions-write-error.helper';
import {
  ADMISSIONS_EVIDENCE_CUSTODY,
  AdmissionsEvidenceCustodyPort,
  assertEvidenceFileAllowed,
  assertReceivable,
  assertReservationLive,
  commitReceipt,
  commitReservation,
  commitVerification,
  EVIDENCE_UPLOAD_TTL_SECONDS,
  EvidenceItemScope,
  evidenceItemStateConflict,
  loadOpenRequest,
  loadScopedItem,
  receiptReplay,
  reserveReplay,
  toEvidenceItemView,
  verifyReplay,
} from './admissions-evidence-item-helper';
import {
  AdmissionsConfirmEvidenceReceiptDto,
  AdmissionsEvidenceItemViewDto,
  AdmissionsEvidenceReservationViewDto,
  AdmissionsEvidenceVerificationViewDto,
  AdmissionsReserveEvidenceItemDto,
  AdmissionsVerifyEvidenceItemDto,
} from './dto/evidence-item.dto';

/**
 * FR-002 evidence responses (BP-APPLICATION-EVIDENCE-REQUEST-AC-001). Reserve
 * puts one item of one open request into private custody through a
 * server-issued, one-purpose capability; confirm records RECEIPT only; verify is
 * a separate staff fact behind its own capability. Every query predicates
 * tenant, school leaf and application; each transition is ZERO_OR_ONE per
 * intent with its audit/outbox fact in the same transaction. Nothing here logs
 * applicant identity or evidence content.
 */
@Injectable()
export class AdmissionsEvidenceItemService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly scope: AdmissionsSchoolScope,
    @Inject(ADMISSIONS_EVIDENCE_CUSTODY)
    private readonly custody: AdmissionsEvidenceCustodyPort,
  ) {}

  async reserve(
    tenantId: string,
    applicationId: string,
    requestId: string,
    dto: AdmissionsReserveEvidenceItemDto,
    actorId: string,
  ): Promise<AdmissionsEvidenceReservationViewDto> {
    const at = await this.enter(tenantId, dto, applicationId, actorId, false);
    assertEvidenceFileAllowed(dto.mime_type, dto.size_bytes);
    const replay = await reserveReplay(this.prisma, at, requestId, dto);
    if (replay) return { item: replay, upload: null };

    const request = await loadOpenRequest(this.prisma, at, requestId);
    let row;
    try {
      row = await this.prisma.$transaction((tx) =>
        commitReservation(tx, this.audit, at, request, dto, actorId),
      );
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const winner = await reserveReplay(this.prisma, at, requestId, dto);
      if (winner) return { item: winner, upload: null };
      throw evidenceItemStateConflict(
        'Another response was reserved at the same time; retry.',
      );
    }
    // The durable reservation exists before any capability is minted; a failed
    // mint leaves an inert RESERVED row that expires unused.
    const { uploadUrl } = await this.custody.issueUploadCapability({
      tenantId,
      path: row.custody_path,
      mimeType: row.declared_mime_type,
      sizeBytes: dto.size_bytes,
      expiresInSeconds: EVIDENCE_UPLOAD_TTL_SECONDS,
    });
    return {
      item: toEvidenceItemView(row),
      upload: {
        upload_url: uploadUrl,
        expires_in: EVIDENCE_UPLOAD_TTL_SECONDS,
      },
    };
  }

  /** Records RECEIPT only. It never verifies or accepts the evidence. */
  async confirmReceipt(
    tenantId: string,
    applicationId: string,
    itemId: string,
    dto: AdmissionsConfirmEvidenceReceiptDto,
    actorId: string,
  ): Promise<AdmissionsEvidenceItemViewDto> {
    const at = await this.enter(tenantId, dto, applicationId, actorId, false);
    const replay = await receiptReplay(this.prisma, at, itemId, dto.intent_id);
    if (replay) return replay;

    const item = await loadScopedItem(this.prisma, at, itemId, {
      requireOpen: true,
    });
    assertReservationLive(item);
    const stored = await this.custody.inspectStoredObject({
      tenantId,
      path: item.custody_path,
    });
    assertReceivable(stored, item);
    try {
      return await this.prisma.$transaction((tx) =>
        commitReceipt(tx, this.audit, at, item, stored, dto.intent_id, actorId),
      );
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const winner = await receiptReplay(
        this.prisma,
        at,
        itemId,
        dto.intent_id,
      );
      if (winner) return winner;
      throw error;
    }
  }

  /** The separate staff verification fact, for a RECEIVED item only. */
  async verify(
    tenantId: string,
    applicationId: string,
    itemId: string,
    dto: AdmissionsVerifyEvidenceItemDto,
    actorId: string,
  ): Promise<AdmissionsEvidenceVerificationViewDto> {
    const at = await this.enter(tenantId, dto, applicationId, actorId, true);
    const replay = await verifyReplay(this.prisma, at, itemId, dto);
    if (replay) return replay;

    const item = await loadScopedItem(this.prisma, at, itemId, {
      requireOpen: false,
    });
    if (item.receipt_state !== 'RECEIVED') {
      throw evidenceItemStateConflict(
        'Only received evidence can be verified.',
      );
    }
    try {
      return await this.prisma.$transaction((tx) =>
        commitVerification(tx, this.audit, at, item, dto, actorId),
      );
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const winner = await verifyReplay(this.prisma, at, itemId, dto);
      if (winner) return winner;
      throw evidenceItemStateConflict(
        'Another verification was recorded at the same time; retry.',
      );
    }
  }

  /**
   * Capability scope first: no grant, a foreign tenant or a foreign school is
   * the same not-found answer as an unknown id. Receipt and verification are
   * distinct capabilities, so holding one never grants the other.
   */
  private async enter(
    tenantId: string,
    dto: { organization_id: string },
    applicationId: string,
    actorId: string,
    verifying: boolean,
  ): Promise<EvidenceItemScope> {
    const capability: AdmissionsCapability = verifying
      ? 'admissions.evidence_verify'
      : 'admissions.evidence_receive';
    await this.scope.assert(
      tenantId,
      actorId,
      dto.organization_id,
      capability,
      'Evidence not found.',
    );
    return { tenantId, organizationId: dto.organization_id, applicationId };
  }
}
