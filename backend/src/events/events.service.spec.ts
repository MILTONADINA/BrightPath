/**
 * PENDING-MIGRATION-COVERAGE: realtime_events @ 20260904120000_durable_realtime_event_feed.sql
 * PENDING-MIGRATION-COVERAGE: realtime_event_retention @ 20260904120000_durable_realtime_event_feed.sql
 */
import { ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { PrismaService } from '../prisma/prisma.service';
import { EventFeedCursorService } from './event-feed-cursor.service';
import type { EventFeedRow } from './event-feed.types';
import { EventsService } from './events.service';

const principal = { tenantId: 'tenant-1', userId: 'user-1' };
const occurredAt = new Date('2026-09-04T12:00:00.000Z');

function row(
  cursor: bigint,
  overrides: Partial<EventFeedRow> = {},
): EventFeedRow {
  return {
    cursor,
    id: `00000000-0000-4000-8000-${cursor.toString().padStart(12, '0')}`,
    tenant_id: principal.tenantId,
    organization_id: null,
    user_id: principal.userId,
    event_type: 'new_notification',
    entity_type: 'notification',
    entity_id: `10000000-0000-4000-8000-${cursor.toString().padStart(12, '0')}`,
    payload: { notificationId: `notification-${cursor}` },
    created_at: occurredAt,
    ...overrides,
  };
}

function fixture() {
  const prisma = {
    // FR-007: a caller with no role row is looked up in the grant store.
    access_grants: { findMany: jest.fn().mockResolvedValue([]) },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: null }]),
    },
    realtime_events: {
      findFirst: jest.fn().mockResolvedValue({ cursor: 3n }),
      findMany: jest.fn(),
    },
    realtime_event_retention: {
      findUnique: jest.fn().mockResolvedValue(null),
    },
    notifications: {
      findFirst: jest.fn().mockResolvedValue({ id: 'visible' }),
    },
    message_recipients: { findFirst: jest.fn() },
    conversation_messages: { findFirst: jest.fn() },
    conversation_participants: { findFirst: jest.fn() },
    attendance_records: { findFirst: jest.fn() },
    classes: { findFirst: jest.fn() },
    staff: { findFirst: jest.fn() },
    grades: { findFirst: jest.fn() },
  };
  const cursor = new EventFeedCursorService(
    new ConfigService({ SUPABASE_JWT_SECRET: 'feed-test-secret' }),
  );
  return {
    prisma,
    cursor,
    service: new EventsService(prisma as unknown as PrismaService, cursor),
  };
}

describe('EventsService durable cursor feed [PENDING MIGRATION — NOT DEPLOYED: realtime_events] [PENDING MIGRATION — NOT DEPLOYED: realtime_event_retention]', () => {
  it('returns a current opaque anchor on the first bounded poll', async () => {
    const { service, cursor, prisma } = fixture();
    const result = await service.list(principal, { limit: 25 });

    expect(result).toMatchObject({
      events: [],
      pagination: 'LIVE_KEYSET',
      has_more: false,
      resync_required: false,
      retry_after_ms: 10_000,
    });
    expect(
      cursor.decode(result.next_cursor, principal.tenantId, principal.userId)
        ?.cursor,
    ).toBe(3n);
    expect(prisma.realtime_events.findMany).not.toHaveBeenCalled();
  });

  it('returns authorized hints and advances the principal-bound cursor', async () => {
    const { service, cursor, prisma } = fixture();
    const event = row(1n, { payload: ['never-trust-event-body'] });
    prisma.realtime_events.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([event]);
    const after = cursor.encode(principal.tenantId, principal.userId, 0n);

    const result = await service.list(principal, { after, limit: 25 });

    expect(result.events).toEqual([
      {
        id: event.id,
        type: 'new_notification',
        entity_type: 'notification',
        entity_id: event.entity_id,
        payload: {},
        occurred_at: occurredAt.toISOString(),
      },
    ]);
    expect(result).toMatchObject({
      pagination: 'LIVE_KEYSET',
      has_more: false,
      resync_required: false,
      retry_after_ms: 2_000,
    });
    expect(
      cursor.decode(result.next_cursor, principal.tenantId, principal.userId)
        ?.cursor,
    ).toBe(1n);
    expect(prisma.notifications.findFirst).toHaveBeenCalledWith({
      where: {
        id: event.entity_id,
        tenant_id: principal.tenantId,
        recipient_id: principal.userId,
        deleted_at: null,
      },
      select: { id: true },
    });
  });

  it('requires resync for invalid, cross-principal, or ahead cursors', async () => {
    const { service, cursor, prisma } = fixture();
    const otherUserCursor = cursor.encode(principal.tenantId, 'user-2', 1n);

    await expect(
      service.list(principal, { after: otherUserCursor, limit: 25 }),
    ).resolves.toMatchObject({ resync_required: true, events: [] });
    const ahead = cursor.encode(principal.tenantId, principal.userId, 99n);
    await expect(
      service.list(principal, { after: ahead, limit: 25 }),
    ).resolves.toMatchObject({ resync_required: true, events: [] });
    expect(prisma.realtime_events.findMany).not.toHaveBeenCalled();
  });

  it('requires resync when structurally visible history expired', async () => {
    const { service, cursor, prisma } = fixture();
    prisma.realtime_events.findMany.mockResolvedValueOnce([row(1n)]);
    const after = cursor.encode(principal.tenantId, principal.userId, 0n);

    await expect(
      service.list(principal, { after, limit: 25 }),
    ).resolves.toMatchObject({ events: [], resync_required: true });
    expect(prisma.notifications.findFirst).not.toHaveBeenCalled();
  });

  it('closes a cleanup race with the durable retention watermark', async () => {
    const { service, cursor, prisma } = fixture();
    prisma.realtime_event_retention.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ pruned_through_cursor: 2n });
    prisma.realtime_events.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);
    const after = cursor.encode(principal.tenantId, principal.userId, 0n);

    const result = await service.list(principal, { after, limit: 25 });
    expect(result).toMatchObject({ events: [], resync_required: true });
    expect(
      cursor.decode(result.next_cursor, principal.tenantId, principal.userId)
        ?.cursor,
    ).toBe(3n);
  });

  it('paginates authorized rows deterministically without skipping', async () => {
    const { service, cursor, prisma } = fixture();
    prisma.realtime_events.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([row(1n), row(2n)]);
    const after = cursor.encode(principal.tenantId, principal.userId, 0n);

    const result = await service.list(principal, { after, limit: 1 });
    expect(result.events).toHaveLength(1);
    expect(result.has_more).toBe(true);
    expect(
      cursor.decode(result.next_cursor, principal.tenantId, principal.userId)
        ?.cursor,
    ).toBe(1n);
  });

  it('advances across revoked rows and advertises an immediately known scan', async () => {
    const { service, cursor, prisma } = fixture();
    prisma.realtime_events.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        row(1n, { entity_type: 'removed_entity' }),
        row(2n, { entity_type: 'removed_entity' }),
      ]);
    const after = cursor.encode(principal.tenantId, principal.userId, 0n);

    const result = await service.list(principal, { after, limit: 1 });
    expect(result.events).toEqual([]);
    expect(result.has_more).toBe(true);
    expect(
      cursor.decode(result.next_cursor, principal.tenantId, principal.userId)
        ?.cursor,
    ).toBe(2n);
  });

  it('fails closed when the principal has no active recognized role', async () => {
    const { service, prisma } = fixture();
    prisma.user_roles.findMany.mockResolvedValue([{ role: 'invented_role' }]);
    await expect(service.list(principal, { limit: 25 })).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });
});
