import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { requiredOrganizationRecordScopeWhere } from '../common/organization-scope.helper';
import { exportCapabilityUsable } from './rights-fulfilment.helper';
import { PrivacyActor, auditPrivacy } from './privacy-rights-scope.helper';
import { PrivacyRedeemRightsExportDto } from './dto/privacy-rights-export.dto';
import {
  capabilityInvalid,
  capabilityTokenDigest,
  exportDisabled,
} from './rights-case-export-helper';
import {
  RIGHTS_EXPORT_ARTIFACT_STORE,
  RightsExportArtifactStorePort,
} from './rights-case-export-ports';

type RedeemVerdict =
  | { readonly ok: true; readonly artifactRef: string; readonly digest: string }
  | { readonly ok: false };

/**
 * Feature 83 FR-015 / US-83.8: redeem a rights-export capability exactly
 * once. The capability is bound to the verified requester (the calling
 * principal) and the case; a second use, a wrong requester, a revoked or an
 * expired capability all answer the same non-disclosing
 * RIGHTS.EXPORT.CAPABILITY_INVALID. The download (or the denial) is audited
 * and the consumption committed before any byte is released.
 */
@Injectable()
export class RightsCaseExportDeliveryService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(RIGHTS_EXPORT_ARTIFACT_STORE)
    private readonly artifacts: RightsExportArtifactStorePort,
  ) {}

  async redeem(actor: PrivacyActor, dto: PrivacyRedeemRightsExportDto) {
    const tokenDigest = capabilityTokenDigest(dto.token);
    const verdict = await this.prisma.$transaction(
      (tx): Promise<RedeemVerdict> =>
        this.consume(tx, actor, dto.case_id, tokenDigest),
    );
    if (!verdict.ok) throw capabilityInvalid();
    const artifact = await this.artifacts.open(
      actor.tenantId,
      verdict.artifactRef,
    );
    if (!artifact) throw exportDisabled();
    return { ...artifact, digest: verdict.digest };
  }

  private async consume(
    tx: Prisma.TransactionClient,
    actor: PrivacyActor,
    caseId: string,
    tokenDigest: string,
  ): Promise<RedeemVerdict> {
    const cap = await tx.rights_export_capabilities.findFirst({
      where: {
        tenant_id: actor.tenantId,
        case_id: caseId,
        token_digest: tokenDigest,
        ...(requiredOrganizationRecordScopeWhere(
          actor.scope,
        ) as Prisma.rights_export_capabilitiesWhereInput),
      },
      select: {
        id: true,
        case_id: true,
        requester_ref: true,
        token_digest: true,
        expires_at: true,
        consumed_at: true,
        revoked_at: true,
        rights_access_exports: { select: { artifact_ref: true, digest: true } },
      },
    });
    const now = new Date();
    const usable = exportCapabilityUsable(
      cap && {
        tokenDigest: cap.token_digest,
        caseId: cap.case_id,
        requesterRef: cap.requester_ref,
        expiresAt: cap.expires_at,
        // A revoked capability is treated exactly like a used one.
        consumedAt: cap.consumed_at ?? cap.revoked_at,
      },
      tokenDigest,
      actor.userId,
      caseId,
      now,
    );
    const artifactRef = cap?.rights_access_exports.artifact_ref ?? null;
    const consumed =
      usable.ok &&
      artifactRef !== null &&
      cap !== null &&
      (
        await tx.rights_export_capabilities.updateMany({
          where: {
            id: cap.id,
            tenant_id: actor.tenantId,
            case_id: caseId,
            consumed_at: null,
            revoked_at: null,
            expires_at: { gt: now },
          },
          data: { consumed_at: now },
        })
      ).count === 1;
    await auditPrivacy(
      tx,
      actor,
      consumed
        ? 'privacy.rights_export.downloaded'
        : 'privacy.rights_export.redeem_denied',
      'rights_case',
      caseId,
      { capability_id: consumed && cap ? cap.id : null },
    );
    if (!consumed || !cap || artifactRef === null) return { ok: false };
    return {
      ok: true,
      artifactRef,
      digest: cap.rights_access_exports.digest,
    };
  }
}
