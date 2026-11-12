import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { LeafScope } from './activities-facts.port';
import {
  ACTIVITY_KEYSET_ORDER,
  activityKeysetWhere,
  activityLeafWhere,
  activityListPaging,
  activityPage,
} from './activities-list-cursor.helper';
import type {
  ActivityEventListItemDto,
  ActivityEventListPageDto,
  ActivityParticipationListItemDto,
  ActivityParticipationListPageDto,
  ActivityResultListItemDto,
  ActivityResultListPageDto,
} from './dto/activity-lists.dto';

export interface ActivityListQuery {
  limit?: number;
  cursor?: string;
}

/**
 * FR-001/FR-003/FR-004/FR-008 list reads over the versioned BP-ACTIVITY tables
 * (never the legacy activity_participation / activity_sessions rows). Every
 * query carries tenant_id AND the leaf organization_id resolved from the
 * caller's capability grant; a filter naming another tenant's or leaf's id
 * therefore yields an empty page, never a row (INV-AUTHZ-025).
 */
@Injectable()
export class ActivitiesListsService {
  constructor(private readonly prisma: PrismaService) {}

  async listEvents(
    scope: LeafScope,
    query: ActivityListQuery & { activity_id?: string },
  ): Promise<ActivityEventListPageDto> {
    const filters = { activity_id: query.activity_id };
    const { limit, key, mint } = activityListPaging(
      'events',
      scope,
      filters,
      query,
    );
    const rows = await this.prisma.activity_events.findMany({
      where: {
        ...activityLeafWhere(scope),
        ...(query.activity_id ? { activity_id: query.activity_id } : {}),
        ...activityKeysetWhere(key),
      },
      orderBy: ACTIVITY_KEYSET_ORDER,
      take: limit + 1,
    });
    const page = activityPage(rows, limit, mint);
    const versions = page.rows.length
      ? await this.prisma.activity_event_versions.findMany({
          where: {
            ...activityLeafWhere(scope),
            OR: page.rows.map((r) => ({
              event_id: r.id,
              version: r.current_version,
            })),
          },
          take: page.rows.length,
        })
      : [];
    const byEvent = new Map(versions.map((v) => [v.event_id, v]));
    const data = page.rows.map((r): ActivityEventListItemDto => {
      const v = byEvent.get(r.id);
      return {
        id: r.id,
        activity_id: r.activity_id,
        status: r.status,
        current_version: r.current_version,
        starts_at: v?.starts_at ?? null,
        ends_at: v?.ends_at ?? null,
        location: v?.location ?? null,
        created_at: r.created_at,
      };
    });
    return { data, has_more: page.has_more, next_cursor: page.next_cursor };
  }

  async listParticipations(
    scope: LeafScope,
    query: ActivityListQuery & { activity_id?: string },
  ): Promise<ActivityParticipationListPageDto> {
    const filters = { activity_id: query.activity_id };
    const { limit, key, mint } = activityListPaging(
      'participations',
      scope,
      filters,
      query,
    );
    const rows = await this.prisma.activity_participation_records.findMany({
      where: {
        ...activityLeafWhere(scope),
        ...(query.activity_id ? { activity_id: query.activity_id } : {}),
        ...activityKeysetWhere(key),
      },
      // FR-010: allowlist; no learner name, consent/custody ref or free text.
      select: {
        id: true,
        activity_id: true,
        learner_id: true,
        period_id: true,
        status: true,
        effective_from: true,
        effective_to: true,
        created_at: true,
      },
      orderBy: ACTIVITY_KEYSET_ORDER,
      take: limit + 1,
    });
    const page = activityPage(rows, limit, mint);
    // The select above is the allowlist; spread keeps Date values intact.
    const data = page.rows.map((r): ActivityParticipationListItemDto => ({
      ...r,
    }));
    return { data, has_more: page.has_more, next_cursor: page.next_cursor };
  }

  async listResults(
    scope: LeafScope,
    query: ActivityListQuery & { participation_id?: string },
  ): Promise<ActivityResultListPageDto> {
    const filters = { participation_id: query.participation_id };
    const { limit, key, mint } = activityListPaging(
      'results',
      scope,
      filters,
      query,
    );
    const rows = await this.prisma.activity_results.findMany({
      where: {
        ...activityLeafWhere(scope),
        ...(query.participation_id
          ? { participation_id: query.participation_id }
          : {}),
        ...activityKeysetWhere(key),
      },
      orderBy: ACTIVITY_KEYSET_ORDER,
      take: limit + 1,
    });
    const page = activityPage(rows, limit, mint);
    if (page.rows.length === 0) {
      return { data: [], has_more: false, next_cursor: null };
    }
    const ids = page.rows.map((r) => r.id);
    const heads = await this.prisma.activity_result_versions.groupBy({
      by: ['result_id'],
      where: { ...activityLeafWhere(scope), result_id: { in: ids } },
      _max: { version: true },
    });
    const [versions, published] = await Promise.all([
      this.prisma.activity_result_versions.findMany({
        where: {
          ...activityLeafWhere(scope),
          OR: heads.map((h) => ({
            result_id: h.result_id,
            version: h._max.version ?? 0,
          })),
        },
        take: ids.length,
      }),
      this.prisma.activity_recognitions.findMany({
        where: {
          ...activityLeafWhere(scope),
          result_id: { in: ids },
          state: 'PUBLISHED',
        },
        select: { result_id: true },
        take: ids.length,
      }),
    ]);
    const current = new Map(versions.map((v) => [v.result_id, v]));
    const publishedIds = new Set(published.map((p) => p.result_id));
    // A result without a readable current version is omitted, never invented.
    const data = page.rows.flatMap((r): ActivityResultListItemDto[] => {
      const v = current.get(r.id);
      if (!v) return [];
      return [
        {
          id: r.id,
          participation_id: r.participation_id,
          version: v.version,
          value: v.value,
          source_ref: v.source_ref,
          published: publishedIds.has(r.id),
          created_at: r.created_at,
        },
      ];
    });
    return { data, has_more: page.has_more, next_cursor: page.next_cursor };
  }
}
