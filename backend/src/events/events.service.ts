import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  EVENT_FEED_DEFAULT_LIMIT,
  EventFeedQueryDto,
  EventFeedResponseDto,
} from './dto/event-feed.dto';
import { EventFeedCursorService } from './event-feed-cursor.service';
import { authorizedEventRows } from './event-feed-authorization.helper';
import {
  authorizedTeacherGrantRows,
  loadEventFeedAuthority,
} from './event-feed-teacher-grant.helper';
import {
  candidateEventRows,
  currentEventHead,
  currentPrunedThroughCursor,
  expiredCandidateEventRows,
  EVENT_FEED_SCAN_LIMIT,
} from './event-feed-query.helper';
import type { EventFeedPrincipal, EventFeedRow } from './event-feed.types';

const ACTIVE_RETRY_MS = 2_000;
const IDLE_RETRY_MS = 10_000;

function safePayload(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function responseEvent(row: EventFeedRow) {
  return {
    id: row.id,
    type: row.event_type,
    entity_type: row.entity_type,
    entity_id: row.entity_id,
    payload: safePayload(row.payload),
    occurred_at: row.created_at.toISOString(),
  };
}

@Injectable()
export class EventsService {
  private readonly logger = new Logger(EventsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly cursors: EventFeedCursorService,
  ) {}

  async list(
    principal: EventFeedPrincipal,
    query: EventFeedQueryDto,
  ): Promise<EventFeedResponseDto> {
    const now = new Date();
    const { roleRows, reader } = await loadEventFeedAuthority(
      this.prisma,
      principal,
    );
    const limit = query.limit ?? EVENT_FEED_DEFAULT_LIMIT;
    const head = await currentEventHead(this.prisma, principal.tenantId);

    if (!query.after) return this.anchor(principal, head, false);
    const decoded = this.cursors.decode(
      query.after,
      principal.tenantId,
      principal.userId,
      now.getTime(),
    );
    if (!decoded || decoded.cursor > head) {
      return this.anchor(principal, head, true);
    }

    const expired = await expiredCandidateEventRows(
      this.prisma,
      reader,
      roleRows,
      decoded.cursor,
      now,
    );
    if (expired.length > 0) {
      return this.anchor(principal, head, true);
    }

    const scanLimit = Math.min(EVENT_FEED_SCAN_LIMIT, limit + 1);
    const scanned = await candidateEventRows(
      this.prisma,
      reader,
      roleRows,
      decoded.cursor,
      now,
      scanLimit,
    );
    const visible = reader.teacherSchools
      ? await authorizedTeacherGrantRows(
          this.prisma,
          { ...reader, teacherSchools: reader.teacherSchools },
          scanned,
        )
      : await authorizedEventRows(this.prisma, principal, roleRows, scanned);
    // Cleanup may race the preceding reads. Its watermark is committed in the
    // same transaction as deletion; reading it after the scans closes that
    // window and prevents a silently incomplete page.
    const prunedThrough = await currentPrunedThroughCursor(
      this.prisma,
      principal.tenantId,
    );
    if (decoded.cursor < prunedThrough) {
      return this.anchor(
        principal,
        head > prunedThrough ? head : prunedThrough,
        true,
      );
    }

    const visibleHasMore = visible.length > limit;
    const scanHasMore =
      scanned.length === scanLimit &&
      (scanned[scanned.length - 1]?.cursor ?? decoded.cursor) < head;
    const hasMore = visibleHasMore || scanHasMore;
    const page = visible.slice(0, limit);
    const nextPosition = visibleHasMore
      ? page[page.length - 1].cursor
      : (scanned[scanned.length - 1]?.cursor ?? decoded.cursor);
    const oldestLagMs = page.length
      ? Math.max(0, now.getTime() - page[0].created_at.getTime())
      : 0;
    const newestLagMs = page.length
      ? Math.max(0, now.getTime() - page[page.length - 1].created_at.getTime())
      : 0;

    this.logger.log(
      `event_feed_poll tenant=${principal.tenantId} user=${principal.userId} ` +
        `scanned=${scanned.length} delivered=${page.length} ` +
        `oldest_lag_ms=${oldestLagMs} newest_lag_ms=${newestLagMs}`,
    );
    return {
      events: page.map(responseEvent),
      pagination: 'LIVE_KEYSET',
      next_cursor: this.cursors.encode(
        principal.tenantId,
        principal.userId,
        nextPosition,
        now.getTime(),
      ),
      has_more: hasMore,
      resync_required: false,
      retry_after_ms: hasMore || page.length ? ACTIVE_RETRY_MS : IDLE_RETRY_MS,
    };
  }

  private anchor(
    principal: EventFeedPrincipal,
    head: bigint,
    resyncRequired: boolean,
  ): EventFeedResponseDto {
    if (resyncRequired) {
      this.logger.warn(
        `event_feed_resync tenant=${principal.tenantId} user=${principal.userId}`,
      );
    }
    return {
      events: [],
      pagination: 'LIVE_KEYSET',
      next_cursor: this.cursors.encode(
        principal.tenantId,
        principal.userId,
        head,
      ),
      has_more: false,
      resync_required: resyncRequired,
      retry_after_ms: IDLE_RETRY_MS,
    };
  }
}
