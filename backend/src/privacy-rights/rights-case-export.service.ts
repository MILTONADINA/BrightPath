import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { buildAccessExport } from './rights-fulfilment.helper';
import {
  PrivacyActor,
  auditPrivacy,
  isUniqueViolation,
} from './privacy-rights-scope.helper';
import {
  PrivacyIssueRightsExportCapabilityDto,
  PrivacyPrepareRightsExportDto,
} from './dto/privacy-rights-export.dto';
import {
  EXPORT_DELIVERY_MODE,
  EXPORT_IRREVERSIBILITY_NOTICE_KEY,
  applyWithholdings,
  assertExportable,
  boundRequesterRef,
  canonicalExportBytes,
  capabilityInvalid,
  copyStatesFromWorkItems,
  exportDisabled,
  exportManifest,
  findAccessExport,
  loadExportableCase,
  newCapabilityToken,
  writeAccessExport,
} from './rights-case-export-helper';
import {
  RIGHTS_EXPORT_ARTIFACT_STORE,
  RIGHTS_EXPORT_CAPABILITY_POLICY,
  RIGHTS_SOURCE_INVENTORY,
  RightsExportArtifactStorePort,
  RightsExportCapabilityPolicyPort,
  RightsSourceInventoryPort,
} from './rights-case-export-ports';

/**
 * Feature 83 FR-015 / US-83.8 (BP-RIGHTS-ACCESS-001): prepare one stable,
 * redacted export per approved access or portability case and issue a
 * single-use, short-lived capability bound to the verified requester and the
 * case. Every issuance is audited in the same transaction; the export is never
 * returned inline. Release 1 delivers manually through the school.
 */
@Injectable()
export class RightsCaseExportService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(RIGHTS_SOURCE_INVENTORY)
    private readonly inventory: RightsSourceInventoryPort,
    @Inject(RIGHTS_EXPORT_ARTIFACT_STORE)
    private readonly artifacts: RightsExportArtifactStorePort,
    @Inject(RIGHTS_EXPORT_CAPABILITY_POLICY)
    private readonly policy: RightsExportCapabilityPolicyPort,
  ) {}

  /** Idempotent per case: a second prepare returns the same stable export. */
  async prepare(
    actor: PrivacyActor,
    caseId: string,
    dto: PrivacyPrepareRightsExportDto,
  ) {
    const c = await loadExportableCase(this.prisma, actor, caseId);
    const subjectRef = assertExportable(c);
    const existing = await findAccessExport(this.prisma, actor, caseId);
    if (existing) return exportManifest(existing);

    const scope = {
      tenantId: actor.tenantId,
      organizationId: c.organization_id,
      caseId,
      subjectRef,
    };
    const records = await this.inventory.collect(scope);
    if (records === null) throw exportDisabled();
    const items = await this.prisma.rights_work_items.findMany({
      where: { tenant_id: actor.tenantId, case_id: caseId },
      select: { store: true, state: true },
      orderBy: { store: 'asc' },
      take: 20,
    });
    const withholdings = dto.withholdings ?? [];
    const exp = buildAccessExport(
      subjectRef,
      applyWithholdings(records, withholdings),
      copyStatesFromWorkItems(items),
    );
    const artifactRef = await this.artifacts.put(
      scope,
      exp.digest,
      canonicalExportBytes(caseId, exp),
    );
    try {
      const row = await this.prisma.$transaction(async (tx) => {
        const fresh = await loadExportableCase(tx, actor, caseId);
        assertExportable(fresh);
        return writeAccessExport(tx, actor, fresh, exp, {
          subjectRef,
          withholdings,
          appealPath: dto.appeal_path,
          artifactRef,
          intentId: dto.intent_id,
        });
      });
      return exportManifest(row);
    } catch (err) {
      if (!isUniqueViolation(err)) throw err;
      const prior = await findAccessExport(this.prisma, actor, caseId);
      if (!prior) throw err;
      return exportManifest(prior);
    }
  }

  /**
   * Issues the one active capability for the case (any earlier unconsumed one
   * is revoked). Only the token digest is stored; the bearer is returned once
   * and never cached (the route is exempt from the response cache).
   */
  async issue(
    actor: PrivacyActor,
    caseId: string,
    dto: PrivacyIssueRightsExportCapabilityDto,
  ) {
    const lifetime = this.policy.lifetimeMs();
    if (lifetime === null || !Number.isFinite(lifetime) || lifetime <= 0) {
      throw exportDisabled();
    }
    const { token, digest } = newCapabilityToken();
    try {
      return await this.prisma.$transaction(async (tx) => {
        const c = await loadExportableCase(tx, actor, caseId);
        assertExportable(c);
        if (boundRequesterRef(c) !== dto.requester_ref) {
          throw capabilityInvalid();
        }
        const exp = await findAccessExport(tx, actor, caseId);
        if (!exp || exp.artifact_ref === null) throw exportDisabled();
        const now = new Date();
        await tx.rights_export_capabilities.updateMany({
          where: {
            tenant_id: actor.tenantId,
            case_id: caseId,
            consumed_at: null,
            revoked_at: null,
          },
          data: { revoked_at: now },
        });
        const cap = await tx.rights_export_capabilities.create({
          data: {
            tenant_id: actor.tenantId,
            organization_id: c.organization_id,
            case_id: caseId,
            export_id: exp.id,
            requester_ref: dto.requester_ref,
            token_digest: digest,
            issued_at: now,
            expires_at: new Date(now.getTime() + lifetime),
            intent_id: dto.intent_id,
            issued_by: actor.userId,
          },
          select: { id: true, expires_at: true },
        });
        await auditPrivacy(
          tx,
          actor,
          'privacy.rights_export.capability_issued',
          'rights_case',
          caseId,
          { capability_id: cap.id, export_digest: exp.digest },
        );
        return {
          capability_id: cap.id,
          case_id: caseId,
          token,
          expires_at: cap.expires_at,
          delivery: EXPORT_DELIVERY_MODE,
          notice_key: EXPORT_IRREVERSIBILITY_NOTICE_KEY,
        };
      });
    } catch (err) {
      if (!isUniqueViolation(err)) throw err;
      throw new DomainException(
        ErrorCode.RIGHTS_EXPORT_ISSUE_REPLAYED,
        'This intent already issued a capability; issue again with a new intent_id',
      );
    }
  }
}
