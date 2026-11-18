import {
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  SetMetadata,
} from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsObject,
  IsOptional,
  IsUUID,
  Matches,
  Max,
  Min,
} from 'class-validator';
import { AuditService } from '../audit/audit.service';
import type { LmsOfflineCapabilityId } from '../common/capabilities/lms-offline.capabilities';
import { ErrorCode } from '../common/errors/error-codes';
import {
  partitionBytesRefusal,
  type LmsOfflineOperation,
  type LmsOfflineProfile,
} from '../common/graph-lms-offline-experience-policy-helper';
import { PrismaService } from '../prisma/prisma.service';
import type { LmsOfflineActor } from '../lms/lms-offline-actor';
import { LmsOfflineCapabilityService } from '../lms/lms-offline-capability.service';
import {
  deniedAudit,
  intentReused,
  leaseStateOf,
  leaseUnusable,
  preloadRefused,
  requestDigest,
  resourceNotFound,
} from '../lms/lms-offline-experience.helper';
import { activePartitionBytes } from '../lms/lms-offline-preload.helper';
import { LMS_OFFLINE_PROFILE } from '../lms/lms-offline-profile';
import { LMS_OFFLINE_OPERATION_KEY } from '../lms/lms-offline-profile.guard';
import { LmsOfflineTransferService } from '../lms/lms-offline-transfer.service';
import { LmsOfflineTransferAckDto } from '../lms/dto/lms-offline-manifest.dto';
import type { OfflineRecoveryProfileStamp } from './offline-recovery-issuance.helper';

// ------------------------------------------------------------ vocabulary

/**
 * Feature 69 API Requirements: the existing legacy routes migrate onto the
 * LMS offline authorization model. These ids are declared to the shared
 * LmsOfflineProfileGuard through its own metadata key, so a route is admitted
 * only when the active profile lists the id. FIRST_SCHOOL_PORTAL_V1 lists
 * none (LB-18 online-only), so every legacy route answers the single
 * disabled-operation response before any domain read. The ids are part of
 * the closed LMS_OFFLINE_OPERATIONS vocabulary; this list is the legacy subset.
 */
export const LMS_OFFLINE_LEGACY_OPERATIONS = [
  'lms.offline.pack.list',
  'lms.offline.pack.create',
  'lms.offline.pack.download',
  'lms.pwa.install',
] as const satisfies readonly LmsOfflineOperation[];
export type LmsOfflineLegacyOperation =
  (typeof LMS_OFFLINE_LEGACY_OPERATIONS)[number];

/** Declares the closed legacy operation id a route serves. */
export const LmsOfflineLegacyOperationId = (
  operationId: LmsOfflineLegacyOperation,
) => SetMetadata(LMS_OFFLINE_OPERATION_KEY, operationId);

/** Authorization resource kind a pack download lease is bound to. */
export const OFFLINE_PACK_RESOURCE_KIND = 'offline_pack';

/**
 * FR-005 transfer category of a pack download. The spec names no category
 * vocabulary and no lms_transfer_limits row is seeded for it, so the verdict
 * is `category_undeclared` and every download is refused before any costly
 * transfer until an evidence-backed limit row exists (open question).
 */
export const OFFLINE_PACK_TRANSFER_CATEGORY = 'offline_pack';

/**
 * OWNER-GRANT-001 is OPEN and the closed capability vocabulary names no pack
 * capability, so pack routes draw on the preload capability (packs are
 * preload content). The capability source grants nothing: deny by default.
 */
const PACK_CAPABILITY: LmsOfflineCapabilityId = 'lms.offline.preload.authorize';
const DOWNLOAD: LmsOfflineLegacyOperation = 'lms.offline.pack.download';
const AUTH_SCAN_CAP = 10;
const DEVICE_ID = /^[A-Za-z0-9._:-]{1,128}$/;

/** The disabled-operation body, byte-identical to LmsOfflineProfileGuard's. */
export function operationDisabled(): NotFoundException {
  return new NotFoundException({
    statusCode: 404,
    error: 'Not Found',
    code: ErrorCode.RELEASE_OPERATION_DISABLED,
    message: 'This operation is not enabled by the active release profile.',
  });
}

// ------------------------------------------------------------------- DTOs

/** Query for GET /lms/offline/packs: one ADR-006 leaf school, bounded page. */
export class LmsOfflinePackListQueryDto {
  @ApiProperty({ format: 'uuid', description: 'ADR-006 leaf school' })
  @IsUUID()
  organization_id!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  classId?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ minimum: 0, maximum: 10000, default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(10000)
  offset?: number;
}

/**
 * Body for POST /lms/offline/packs/:id/download under a live lease. The
 * FR-005 data-cost acknowledgement comes from LmsOfflineTransferAckDto; it is
 * not part of the intent digest, because a warning answer writes nothing.
 */
export class LmsOfflinePackDownloadDto extends LmsOfflineTransferAckDto {
  @ApiProperty({ format: 'uuid', description: 'Logical-effect key' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid', description: 'ADR-006 leaf school' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ description: 'Registered device id (opaque)' })
  @Matches(DEVICE_ID)
  device_id!: string;

  @ApiPropertyOptional({ type: Object, nullable: true })
  @IsOptional()
  @IsObject()
  device_info?: Record<string, unknown> | null;
}

/**
 * `downloaded`: the pack download was recorded under the lease.
 * `warning_required` (FR-005): nothing was transferred or recorded; show the
 * approved data-cost warning named by `warning_key`, then retry with
 * `data_cost_warning_acknowledged: true` and a new Idempotency-Key.
 */
export class LmsOfflinePackDownloadResultDto {
  @ApiProperty() success!: boolean;
  @ApiProperty({ enum: ['downloaded', 'warning_required'] })
  status!: 'downloaded' | 'warning_required';
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  lease_id!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  expires_at!: string | null;
  @ApiProperty({ type: String, nullable: true }) warning_key!: string | null;
  @ApiProperty({ type: Number, nullable: true }) size_bytes!: number | null;
  @ApiProperty({ description: 'True only when resumability is approved' })
  resumable!: boolean;
}

/** Swagger projection of OfflinePackView (offline-packs.service.ts). */
export class LmsOfflinePackDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  school_id!: string | null;
  @ApiProperty() name!: string;
  @ApiProperty({ type: String, nullable: true }) description!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  course_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  department_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  class_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  term_id!: string | null;
  @ApiProperty({ type: Object }) manifest!: Record<string, unknown>;
  @ApiProperty({ type: Number, nullable: true }) size_bytes!: number | null;
  @ApiProperty() file_count!: number;
  @ApiProperty() version!: number;
  @ApiProperty() is_published!: boolean;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  published_at!: string | null;
  @ApiProperty() download_count!: number;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
  @ApiProperty({ type: Object, nullable: true })
  courses!: { name: string } | null;
  @ApiProperty({ type: Object, nullable: true })
  departments!: { name: string } | null;
}

// ------------------------------------------------------------------ gate

interface PackRow {
  id: string;
  version: string | null;
  data_size_bytes: bigint | null;
}

interface DownloadRow {
  lease_id: string | null;
  request_digest: string | null;
}

/**
 * FR-001 / FR-012 / US-69.1 on the legacy pack routes. A pack is served only
 * under a live (unrevoked, unsuperseded, unexpired by server time) lease of an
 * authorization for the exact principal, tenant, school, pack and version on
 * the registered device; the pack size must fit the lease bound and the sum of
 * authorized bytes per principal and device must fit the profile partition
 * bound. Every read carries tenant AND school predicates (Prisma bypasses
 * RLS). Scope misses answer 404 with no existence leak.
 */
@Injectable()
export class OfflineLmsPackGate {
  private readonly logger = new Logger(OfflineLmsPackGate.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly capability: LmsOfflineCapabilityService,
    @Inject(LMS_OFFLINE_PROFILE) private readonly profile: LmsOfflineProfile,
    private readonly transfer: LmsOfflineTransferService,
  ) {}

  /** Explicit per-school grant for list/create; deny by default. */
  async assertSchoolGrant(
    actor: LmsOfflineActor,
    organizationId: string | null | undefined,
    operation: LmsOfflineLegacyOperation,
  ): Promise<string> {
    const granted = organizationId
      ? await this.capability.has(
          actor.tenantId,
          organizationId,
          actor.actorId,
          PACK_CAPABILITY,
        )
      : false;
    if (!organizationId || !granted) {
      this.audit.log(deniedAudit(actor, operation));
      throw resourceNotFound();
    }
    return organizationId;
  }

  /**
   * `stamp` is the feature-28 profile stamp admitted by
   * OfflinePacksService.assertDownloadAdmitted; it is recorded on the
   * download row (NULL when absent).
   */
  async download(
    actor: LmsOfflineActor,
    packId: string,
    dto: LmsOfflinePackDownloadDto,
    stamp?: OfflineRecoveryProfileStamp,
  ): Promise<LmsOfflinePackDownloadResultDto> {
    const digest = requestDigest(DOWNLOAD, actor, {
      pack_id: packId,
      intent_id: dto.intent_id,
      organization_id: dto.organization_id,
      device_id: dto.device_id,
    });
    try {
      return await this.write(actor, packId, dto, digest, stamp);
    } catch (err) {
      // A concurrent request with the same intent committed first: replay it.
      if (!isRawUniqueViolation(err)) throw err;
      return this.write(actor, packId, dto, digest, stamp);
    }
  }

  private write(
    actor: LmsOfflineActor,
    packId: string,
    dto: LmsOfflinePackDownloadDto,
    digest: string,
    stamp?: OfflineRecoveryProfileStamp,
  ): Promise<LmsOfflinePackDownloadResultDto> {
    const org = dto.organization_id;
    return this.prisma.$transaction(async (tx) => {
      // The intent is unique per tenant (uq_offline_pack_downloads_intent), so
      // the replay lookup is keyed like the index; the digest binds the school,
      // so a reused intent for another school is refused, never replayed.
      const prior = await tx.$queryRaw<DownloadRow[]>(Prisma.sql`
        SELECT lease_id, request_digest FROM offline_pack_downloads
        WHERE tenant_id = ${actor.tenantId}::uuid
          AND intent_id = ${dto.intent_id}::uuid
        LIMIT 1`);
      if (prior.length) {
        const leaseId = prior[0].lease_id;
        if (prior[0].request_digest !== digest) throw intentReused();
        if (!leaseId) throw resourceNotFound();
        const replayed = await tx.lms_offline_leases.findFirst({
          where: {
            tenant_id: actor.tenantId,
            organization_id: org,
            principal_id: actor.actorId,
            id: leaseId,
          },
          select: { id: true, expires_at: true },
        });
        if (!replayed) throw resourceNotFound();
        return downloadResult(replayed);
      }
      const packs = await tx.$queryRaw<PackRow[]>(Prisma.sql`
        SELECT id, version, data_size_bytes FROM offline_packs
        WHERE id = ${packId}::uuid
          AND tenant_id = ${actor.tenantId}::uuid
          AND manifest->>'school_id' = ${org}
        LIMIT 1`);
      const pack = packs[0];
      const granted = pack
        ? await this.capability.has(
            actor.tenantId,
            org,
            actor.actorId,
            PACK_CAPABILITY,
          )
        : false;
      if (!pack || !granted) {
        this.audit.log(deniedAudit(actor, DOWNLOAD));
        throw resourceNotFound();
      }
      const version = String(pack.version ?? '1');
      const auths = await tx.lms_offline_authorizations.findMany({
        where: {
          tenant_id: actor.tenantId,
          organization_id: org,
          principal_id: actor.actorId,
          resource_kind: OFFLINE_PACK_RESOURCE_KIND,
          resource_id: pack.id,
        },
        select: { id: true, resource_version: true, expires_at: true },
        orderBy: { created_at: 'desc' },
        take: AUTH_SCAN_CAP,
      });
      const auth = auths.find((a) => a.resource_version === version);
      if (!auth) {
        this.audit.log(deniedAudit(actor, DOWNLOAD));
        throw auths.length
          ? preloadRefused('resource_version_stale')
          : resourceNotFound();
      }
      const lease = await tx.lms_offline_leases.findFirst({
        where: {
          tenant_id: actor.tenantId,
          organization_id: org,
          principal_id: actor.actorId,
          device_id: dto.device_id,
          authorization_id: auth.id,
          superseded_at: null,
        },
        orderBy: { issued_at: 'desc' },
      });
      if (!lease) {
        this.audit.log(deniedAudit(actor, DOWNLOAD));
        throw resourceNotFound();
      }
      const now = new Date();
      const state =
        auth.expires_at.getTime() <= now.getTime()
          ? 'expired'
          : leaseStateOf(lease, now);
      if (state !== 'active') {
        if (state === 'expired') {
          this.logger.warn(`signal=local_lease_expired lease=${lease.id}`);
        }
        throw leaseUnusable(state);
      }
      const bytes =
        pack.data_size_bytes === null ? null : Number(pack.data_size_bytes);
      if (bytes === null || bytes > Number(lease.byte_bound)) {
        this.logger.warn('preload_refused reason=projection_exceeds_bound');
        throw preloadRefused('projection_exceeds_bound');
      }
      // FR-012: this lease is already counted in the active partition sum.
      const held = await activePartitionBytes(
        tx,
        actor,
        org,
        dto.device_id,
        now,
      );
      const overBound = partitionBytesRefusal(
        held,
        0,
        this.profile.partitionByteBound,
      );
      if (overBound) {
        this.logger.warn(`preload_refused reason=${overBound}`);
        throw preloadRefused(overBound);
      }
      // FR-005 before any costly transfer: refuses above the per-category
      // limit, on storage-policy mismatch or beyond the single-request
      // envelope (typed 422, rolls back), and answers the data-cost warning
      // key, writing nothing, until the client acknowledges it.
      const verdict = await this.transfer.evaluate(
        actor,
        {
          organizationId: org,
          category: OFFLINE_PACK_TRANSFER_CATEGORY,
          sizeBytes: bytes,
          warningAcknowledged: dto.data_cost_warning_acknowledged === true,
        },
        tx,
      );
      if (verdict.status === 'warning_required') {
        return warningResult(verdict.warningKey, verdict.sizeBytes);
      }
      await tx.$executeRaw(Prisma.sql`
        INSERT INTO offline_pack_downloads
          (tenant_id, organization_id, pack_id, user_id, device_id,
           lease_id, intent_id, request_digest,
           profile_id, profile_generation)
        VALUES (${actor.tenantId}::uuid, ${org}::uuid, ${pack.id}::uuid,
                ${actor.actorId}::uuid, ${dto.device_id}, ${lease.id}::uuid,
                ${dto.intent_id}::uuid, ${digest},
                ${stamp?.profile_id ?? null},
                ${stamp?.profile_generation ?? null}::int)`);
      await this.audit.logAwait(
        {
          tenantId: actor.tenantId,
          userId: actor.actorId,
          action: 'CREATE',
          resourceType: 'LmsOfflinePackDownload',
          resourceId: pack.id,
          schoolId: org,
          changes: { scope: 'pack.downloaded', lease_id: lease.id },
        },
        { tx },
      );
      return downloadResult(lease, verdict);
    });
  }
}

function downloadResult(
  lease: { id: string; expires_at: Date },
  verdict?: { warningKey: string; resumable: boolean },
): LmsOfflinePackDownloadResultDto {
  return {
    success: true,
    status: 'downloaded',
    lease_id: lease.id,
    expires_at: lease.expires_at.toISOString(),
    warning_key: verdict?.warningKey ?? null,
    size_bytes: null,
    resumable: verdict?.resumable ?? false,
  };
}

function warningResult(
  warningKey: string,
  sizeBytes: number,
): LmsOfflinePackDownloadResultDto {
  return {
    success: false,
    status: 'warning_required',
    lease_id: null,
    expires_at: null,
    warning_key: warningKey,
    size_bytes: sizeBytes,
    resumable: false,
  };
}

/** Raw-SQL unique violation (Prisma P2010 wrapping SQLSTATE 23505). */
function isRawUniqueViolation(err: unknown): boolean {
  if (typeof err !== 'object' || err === null) return false;
  const e = err as { code?: unknown; meta?: { code?: unknown } };
  return e.code === 'P2010' && e.meta?.code === '23505';
}
