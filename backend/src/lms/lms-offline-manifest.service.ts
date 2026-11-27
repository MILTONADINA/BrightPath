import { Injectable, Logger } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import type { LmsOfflineCapabilityId } from '../common/capabilities/lms-offline.capabilities';
import { PrismaService } from '../prisma/prisma.service';
import type { LmsOfflineActor } from './lms-offline-actor';
import { LmsOfflineCapabilityService } from './lms-offline-capability.service';
import {
  deniedAudit,
  leaseStateOf,
  resourceNotFound,
} from './lms-offline-experience.helper';
import {
  LMS_OFFLINE_MANIFEST_DEFAULT_LIMIT,
  LMS_OFFLINE_MANIFEST_MAX_LIMIT,
  type LmsOfflineManifestEntryDto,
  type LmsOfflineManifestPageDto,
  type LmsOfflineManifestQueryDto,
  type LmsOfflineManifestStatus,
} from './dto/lms-offline-manifest.dto';

/**
 * The manifest read is part of the preload-authorization journey; the closed
 * vocabulary names no separate read capability (OWNER-GRANT-001 OPEN), so it
 * draws on the preload capability. The capability source grants nothing.
 */
const CAPABILITY: LmsOfflineCapabilityId = 'lms.offline.preload.authorize';
const OPERATION = 'lms.offline.preload.manifest';

interface LeaseRow {
  id: string;
  authorization_id: string;
  byte_bound: bigint;
  expires_at: Date;
  revoked_at: Date | null;
  superseded_at: Date | null;
}

interface AuthorizationRow {
  id: string;
  resource_kind: string;
  resource_id: string;
  resource_version: string;
  item_bound: number;
  expires_at: Date;
}

/**
 * GET /offline/preload (FR-001, US-69.1, FR-012). Returns the caller's own
 * current (unsuperseded) leases on one registered device in one school, with
 * the authorization each binds to. Every query carries tenant AND school AND
 * principal predicates (Prisma bypasses RLS); the cursor is an extra keyset
 * predicate, never a scope substitute. A revoked lease is reported `locked`
 * and an expired lease or authorization `expired`, status-only, so the
 * device locks the partition at next contact. No content bytes are returned.
 */
@Injectable()
export class LmsOfflineManifestService {
  private readonly logger = new Logger(LmsOfflineManifestService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly capability: LmsOfflineCapabilityService,
  ) {}

  async list(
    actor: LmsOfflineActor,
    query: LmsOfflineManifestQueryDto,
  ): Promise<LmsOfflineManifestPageDto> {
    const granted = await this.capability.has(
      actor.tenantId,
      query.organization_id,
      actor.actorId,
      CAPABILITY,
    );
    if (!granted) {
      this.audit.log(deniedAudit(actor, OPERATION));
      throw resourceNotFound();
    }
    const limit = Math.min(
      query.limit ?? LMS_OFFLINE_MANIFEST_DEFAULT_LIMIT,
      LMS_OFFLINE_MANIFEST_MAX_LIMIT,
    );
    const leases: LeaseRow[] = await this.prisma.lms_offline_leases.findMany({
      where: {
        tenant_id: actor.tenantId,
        organization_id: query.organization_id,
        principal_id: actor.actorId,
        device_id: query.device_id,
        superseded_at: null,
        ...(query.cursor ? { id: { gt: query.cursor } } : {}),
      },
      select: {
        id: true,
        authorization_id: true,
        byte_bound: true,
        expires_at: true,
        revoked_at: true,
        superseded_at: true,
      },
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
    const page = leases.slice(0, limit);
    const nextCursor =
      leases.length > limit ? page[page.length - 1].id : null;
    if (!page.length) return { items: [], next_cursor: nextCursor };

    const authIds = [...new Set(page.map((l) => l.authorization_id))];
    const auths: AuthorizationRow[] =
      await this.prisma.lms_offline_authorizations.findMany({
        where: {
          tenant_id: actor.tenantId,
          organization_id: query.organization_id,
          principal_id: actor.actorId,
          id: { in: authIds },
        },
        select: {
          id: true,
          resource_kind: true,
          resource_id: true,
          resource_version: true,
          item_bound: true,
          expires_at: true,
        },
        take: authIds.length,
      });
    const byId = new Map(auths.map((a) => [a.id, a]));
    const now = new Date();
    const items: LmsOfflineManifestEntryDto[] = [];
    for (const lease of page) {
      const auth = byId.get(lease.authorization_id);
      if (!auth) {
        // A lease whose authorization is outside this exact scope is never
        // reported; the miss is logged without identifiers.
        this.logger.warn('manifest_entry_dropped reason=scope_mismatch');
        continue;
      }
      items.push(manifestEntry(lease, auth, now));
    }
    return { items, next_cursor: nextCursor };
  }
}

/** Server-time status; only a `ready` entry carries usable bounds. */
export function manifestStatus(
  lease: LeaseRow,
  auth: Pick<AuthorizationRow, 'expires_at'>,
  now: Date,
): LmsOfflineManifestStatus {
  const state = leaseStateOf(lease, now);
  if (state === 'revoked' || state === 'superseded') return 'locked';
  if (state === 'expired' || auth.expires_at.getTime() <= now.getTime()) {
    return 'expired';
  }
  return 'ready';
}

function manifestEntry(
  lease: LeaseRow,
  auth: AuthorizationRow,
  now: Date,
): LmsOfflineManifestEntryDto {
  const status = manifestStatus(lease, auth, now);
  const ready = status === 'ready';
  const expiresAt =
    lease.expires_at.getTime() < auth.expires_at.getTime()
      ? lease.expires_at
      : auth.expires_at;
  return {
    lease_id: lease.id,
    authorization_id: auth.id,
    resource_kind: auth.resource_kind,
    resource_id: auth.resource_id,
    resource_version: auth.resource_version,
    status,
    byte_bound: ready ? Number(lease.byte_bound) : null,
    item_bound: ready ? auth.item_bound : null,
    expires_at: expiresAt.toISOString(),
  };
}
