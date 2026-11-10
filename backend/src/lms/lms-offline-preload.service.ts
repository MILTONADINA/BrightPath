import { Inject, Injectable, Logger } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import {
  preloadDeclarationRefusal,
  preloadScopeRefusal,
  type LmsOfflineProfile,
  type PreloadDeclaration,
} from '../common/graph-lms-offline-experience-policy-helper';
import { PrismaService } from '../prisma/prisma.service';
import type { LmsOfflineActor } from './lms-offline-actor';
import { LmsOfflineCapabilityService } from './lms-offline-capability.service';
import {
  authorizationConflict,
  deniedAudit,
  intentReused,
  isUniqueViolation,
  preloadRefused,
  requestDigest,
  resourceNotFound,
  toManifest,
} from './lms-offline-experience.helper';
import {
  activePartitionBytes,
  authorizationData,
  preloadDeclaration,
} from './lms-offline-preload.helper';
import { LMS_OFFLINE_PROFILE } from './lms-offline-profile';
import type {
  LmsOfflineManifestDto,
  LmsOfflinePreloadAuthorizeDto,
} from './dto/lms-offline-experience.dto';

const OPERATION = 'lms.offline.preload.authorize';

/**
 * Authorizes a bounded preload projection (FR-001, FR-012, AC-004). Every
 * declared input is checked before any domain read; the material is read with
 * explicit tenant AND school predicates; the capability comes from an explicit
 * grant (deny by default). The authorization and its first lease are written
 * with the audit fact in one transaction under one intent_id. No content
 * bytes and no signed URL are ever returned.
 */
@Injectable()
export class LmsOfflinePreloadService {
  private readonly logger = new Logger(LmsOfflinePreloadService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly capability: LmsOfflineCapabilityService,
    @Inject(LMS_OFFLINE_PROFILE) private readonly profile: LmsOfflineProfile,
  ) {}

  async authorize(
    actor: LmsOfflineActor,
    dto: LmsOfflinePreloadAuthorizeDto,
  ): Promise<LmsOfflineManifestDto> {
    const declaration = preloadDeclaration(dto);
    const missing = preloadDeclarationRefusal(declaration);
    if (missing) {
      this.logger.warn(`preload_refused reason=${missing}`);
      throw preloadRefused(missing);
    }
    const digest = requestDigest(OPERATION, actor, { ...dto });
    try {
      return await this.write(actor, dto, declaration, digest);
    } catch (err) {
      if (!isUniqueViolation(err)) throw err;
      // A concurrent request with the same intent committed first: replay it;
      // a second authorization of the same scope answers the unique conflict.
      return this.write(actor, dto, declaration, digest).catch((retry) => {
        if (isUniqueViolation(retry)) throw authorizationConflict();
        throw retry;
      });
    }
  }

  private write(
    actor: LmsOfflineActor,
    dto: LmsOfflinePreloadAuthorizeDto,
    declaration: PreloadDeclaration,
    digest: string,
  ): Promise<LmsOfflineManifestDto> {
    return this.prisma.$transaction(async (tx) => {
      const prior = await tx.lms_offline_authorizations.findFirst({
        where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
      });
      if (prior) {
        if (prior.request_digest !== digest) throw intentReused();
        const lease = await tx.lms_offline_leases.findFirst({
          where: {
            tenant_id: actor.tenantId,
            organization_id: prior.organization_id,
            intent_id: dto.intent_id,
          },
        });
        if (!lease) throw resourceNotFound();
        return toManifest(prior, lease);
      }
      const material = await tx.course_materials.findFirst({
        where: {
          tenant_id: actor.tenantId,
          organization_id: dto.organization_id,
          id: dto.resource_id,
        },
        select: { id: true, file_size_bytes: true, updated_at: true },
      });
      const granted = material
        ? await this.capability.has(
            actor.tenantId,
            dto.organization_id,
            actor.actorId,
            OPERATION,
          )
        : false;
      if (!material || !granted) {
        this.audit.log(deniedAudit(actor, OPERATION));
        throw resourceNotFound();
      }
      const now = new Date();
      const refusal = preloadScopeRefusal(
        declaration as Required<PreloadDeclaration>,
        {
          principalMatches: true,
          tenantMatches: true,
          schoolMatches: true,
          resourceFound: true,
          resourceVersionCurrent:
            material.updated_at.toISOString() === dto.resource_version,
          projectionBytes:
            material.file_size_bytes === null
              ? null
              : Number(material.file_size_bytes),
          projectionItems: 1,
          activePartitionBytes: await activePartitionBytes(
            tx,
            actor,
            dto.organization_id,
            dto.device_id,
            now,
          ),
          now,
        },
        this.profile,
      );
      if (refusal) {
        this.logger.warn(`preload_refused reason=${refusal}`);
        throw preloadRefused(refusal);
      }
      const auth = await tx.lms_offline_authorizations.create({
        data: authorizationData(actor, dto, declaration, digest),
      });
      const lease = await tx.lms_offline_leases.create({
        data: {
          tenant_id: actor.tenantId,
          organization_id: dto.organization_id,
          authorization_id: auth.id,
          principal_id: actor.actorId,
          device_id: dto.device_id,
          byte_bound: auth.byte_bound,
          issued_at: now,
          expires_at: auth.expires_at,
          intent_id: dto.intent_id,
          request_digest: digest,
        },
      });
      await this.audit.logAwait(
        {
          tenantId: actor.tenantId,
          userId: actor.actorId,
          action: 'CREATE',
          resourceType: 'LmsOfflineAuthorization',
          resourceId: auth.id,
          schoolId: dto.organization_id,
          changes: { scope: 'preload.authorized', lease_id: lease.id },
        },
        { tx },
      );
      return toManifest(auth, lease);
    });
  }
}
