import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  scopeFromRoleRows,
  type ActorRoleRow,
} from '../../common/organization-scope.helper';
import {
  authorizeDurableCommsOperation,
  DURABLE_PROCESS_RELEASE_COMMS_CAPABILITIES as CAP,
  type DurableProcessReleaseCommsCapability,
} from '../../common/capabilities/durable-process-release-comms.capabilities';
import {
  deriveAnnouncementAudience,
  toAnnouncementVersionDto,
} from './announcement-version-content.helper';
import {
  appendAnnouncementVersion,
  publishVersionedAnnouncement,
  type LifecycleInput,
} from './announcement-versions-write.helper';
import type {
  DurableProcessAnnouncementHistoryDto,
  DurableProcessAnnouncementHistoryQueryDto,
  DurableProcessAnnouncementLifecycleDto,
  DurableProcessAnnouncementVersionDto,
  DurableProcessCorrectAnnouncementDto,
  DurableProcessPublishAnnouncementDto,
} from './dto/announcement-versions.dto';

export interface AnnouncementActor {
  id: string;
  tenantId: string;
  roles: readonly string[];
  roleRows: readonly ActorRoleRow[];
}

/**
 * BP-ANNOUNCEMENT-001: publish, correct, withdraw and republish one ordinary
 * announcement with one authoritative, append-only version history. Every
 * operation is release-admission checked first (LB-07-COMMS keeps them
 * disabled) and then capability checked (deny by default).
 */
@Injectable()
export class AnnouncementVersionsService {
  constructor(private readonly prisma: PrismaService) {}

  async publish(
    dto: DurableProcessPublishAnnouncementDto,
    actor: AnnouncementActor,
  ): Promise<DurableProcessAnnouncementVersionDto> {
    authorizeDurableCommsOperation(CAP.ANNOUNCEMENT_PUBLISH, actor.roles);
    const effectiveAt = new Date(dto.effective_at);
    const expiresAt = dto.expires_at ? new Date(dto.expires_at) : null;
    if (expiresAt && expiresAt.getTime() <= effectiveAt.getTime()) {
      throw new DomainException(
        ErrorCode.ANNOUNCEMENT_SCHEDULE_INVALID,
        'The expiry time must be after the effective time.',
      );
    }
    const audience = await deriveAnnouncementAudience(
      this.prisma,
      actor.tenantId,
      actor.id,
      actor.roleRows,
      dto.audience_ref,
      dto.class_id,
    );
    const result = await publishVersionedAnnouncement(this.prisma, {
      tenantId: actor.tenantId,
      authorId: actor.id,
      audience,
      title: dto.title,
      content: dto.content,
      effectiveAt,
      expiresAt,
      intentId: dto.intent_id,
    });
    return toAnnouncementVersionDto(result.row, result.replayed);
  }

  correct(
    id: string,
    dto: DurableProcessCorrectAnnouncementDto,
    actor: AnnouncementActor,
  ): Promise<DurableProcessAnnouncementVersionDto> {
    return this.lifecycle(CAP.ANNOUNCEMENT_CORRECT, actor, {
      announcementId: id,
      kind: 'CORRECTION',
      baseVersion: dto.base_version,
      intentId: dto.intent_id,
      title: dto.title,
      content: dto.content,
    });
  }

  withdraw(
    id: string,
    dto: DurableProcessAnnouncementLifecycleDto,
    actor: AnnouncementActor,
  ): Promise<DurableProcessAnnouncementVersionDto> {
    return this.lifecycle(CAP.ANNOUNCEMENT_WITHDRAW, actor, {
      announcementId: id,
      kind: 'WITHDRAWAL',
      baseVersion: dto.base_version,
      intentId: dto.intent_id,
    });
  }

  republish(
    id: string,
    dto: DurableProcessAnnouncementLifecycleDto,
    actor: AnnouncementActor,
  ): Promise<DurableProcessAnnouncementVersionDto> {
    return this.lifecycle(CAP.ANNOUNCEMENT_PUBLISH, actor, {
      announcementId: id,
      kind: 'REPUBLISH',
      baseVersion: dto.base_version,
      intentId: dto.intent_id,
    });
  }

  async history(
    id: string,
    query: DurableProcessAnnouncementHistoryQueryDto,
    actor: AnnouncementActor,
  ): Promise<DurableProcessAnnouncementHistoryDto> {
    authorizeDurableCommsOperation(CAP.ANNOUNCEMENT_HISTORY_READ, actor.roles);
    const limit = Math.min(query.limit ?? 25, 100);
    const organizationIds = this.organizationIds(actor);
    const rows = await this.prisma.announcement_versions.findMany({
      where: {
        tenant_id: actor.tenantId,
        announcement_id: id,
        ...(organizationIds
          ? { organization_id: { in: organizationIds } }
          : {}),
        ...(query.before_version
          ? { version_no: { lt: query.before_version } }
          : {}),
      },
      orderBy: { version_no: 'desc' },
      take: limit + 1,
    });
    const page = rows.slice(0, limit);
    return {
      data: page.map((row) => toAnnouncementVersionDto(row, false)),
      next_before_version:
        rows.length > limit ? page[page.length - 1].version_no : null,
    };
  }

  private async lifecycle(
    capability: DurableProcessReleaseCommsCapability,
    actor: AnnouncementActor,
    change: Omit<LifecycleInput, 'tenantId' | 'organizationIds' | 'actorId'>,
  ): Promise<DurableProcessAnnouncementVersionDto> {
    authorizeDurableCommsOperation(capability, actor.roles);
    const result = await appendAnnouncementVersion(this.prisma, {
      ...change,
      tenantId: actor.tenantId,
      organizationIds: this.organizationIds(actor),
      actorId: actor.id,
    });
    return toAnnouncementVersionDto(result.row, result.replayed);
  }

  /** Schools the route-authorizing rows cover; null = tenant-wide; [] = none. */
  private organizationIds(actor: AnnouncementActor): string[] | null {
    if (actor.roleRows.length === 0) return [];
    const scope = scopeFromRoleRows(actor.roleRows);
    return scope.tenantWide ? null : scope.organizationIds;
  }
}
