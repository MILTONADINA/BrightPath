import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { NotificationService } from '../notifications/notification.service';
import { PrismaService } from '../prisma/prisma.service';
import { assertMaterializationWithinLimit } from '../common/materialization-limit.helper';
import {
  isMissingSchemaError,
  PENDING_MIGRATION,
  PendingMigrationException,
} from '../common/pending-schema.helper';
import { DunningLevel } from './dunning-ladder';

/**
 * INV-CONTRACT-008: the whole `dunning_dispatches` table ships only in the
 * unapplied 20260817014000_durable_dunning_dispatches.sql. The reservation row
 * IS the idempotency record, so dispatching without it would re-send the same
 * overdue notice on every cron tick. Fail CLOSED — send nothing — but say so
 * ONCE and precisely, instead of logging a misleading per-recipient "delivery
 * failed" for an audience of any size while the real cause (a table this
 * database does not have) never appears anywhere.
 */
const DUNNING_NOTICES = 'Dunning notices';

interface DispatchInput {
  tenantId: string;
  episodeAt: Date;
  daysPastDue: number;
  level: DunningLevel;
  channels: Array<'email' | 'sms' | 'push'>;
  title: string;
  message: string;
}

interface DispatchDeps {
  prisma: PrismaService;
  notifications: NotificationService;
  logger: Logger;
}

async function reserveDispatch(
  prisma: PrismaService,
  input: DispatchInput,
  recipientId: string,
): Promise<string | null> {
  try {
    const created = await prisma.dunning_dispatches.create({
      data: {
        tenant_id: input.tenantId,
        recipient_id: recipientId,
        episode_at: input.episodeAt,
        level: input.level,
        status: 'dispatching',
        attempt_count: 1,
      },
      select: { id: true },
    });
    return created.id;
  } catch (error) {
    // P2021 is ALSO a PrismaClientKnownRequestError, so the P2002 guard below
    // rethrew it as an anonymous failure. Name it before that happens.
    if (isMissingSchemaError(error)) {
      throw new PendingMigrationException(
        DUNNING_NOTICES,
        PENDING_MIGRATION.DURABLE_DUNNING_DISPATCHES,
      );
    }
    if (
      !(error instanceof Prisma.PrismaClientKnownRequestError) ||
      error.code !== 'P2002'
    ) {
      throw error;
    }
  }

  const existing = await prisma.dunning_dispatches.findUnique({
    where: {
      tenant_id_recipient_id_episode_at_level: {
        tenant_id: input.tenantId,
        recipient_id: recipientId,
        episode_at: input.episodeAt,
        level: input.level,
      },
    },
    select: { id: true, status: true, updated_at: true },
  });
  if (!existing || existing.status === 'sent') return null;

  const staleBefore = new Date(Date.now() - 15 * 60_000);
  const retry = await prisma.dunning_dispatches.updateMany({
    where: {
      id: existing.id,
      tenant_id: input.tenantId,
      OR: [
        { status: 'failed' },
        { status: 'dispatching', updated_at: { lt: staleBefore } },
      ],
    },
    data: {
      status: 'dispatching',
      attempt_count: { increment: 1 },
      last_error: null,
      updated_at: new Date(),
    },
  });
  return retry.count === 1 ? existing.id : null;
}

async function listAdminIds(
  prisma: PrismaService,
  tenantId: string,
): Promise<string[]> {
  const ids = new Set<string>();
  let scannedRoles = 0;
  let cursor: string | undefined;
  for (;;) {
    const page = await prisma.user_roles.findMany({
      where: {
        tenant_id: tenantId,
        role: { in: ['admin', 'school_admin', 'owner'] },
      },
      select: { id: true, user_id: true },
      orderBy: { id: 'asc' },
      take: 100,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
    // INV-TRUTH-006 / INV-VERIFY-013: de-duplication can keep Set.size small
    // while an unbounded number of role rows are scanned, so charge source rows.
    assertMaterializationWithinLimit(
      scannedRoles,
      page.length,
      'dunning administrator audience',
    );
    scannedRoles += page.length;
    for (const role of page) ids.add(role.user_id);
    if (page.length < 100) break;
    cursor = page[page.length - 1].id;
  }
  return [...ids];
}

export async function dispatchDunningNotifications(
  deps: DispatchDeps,
  input: DispatchInput,
): Promise<void> {
  const recipients = await listAdminIds(deps.prisma, input.tenantId);
  for (const recipientId of recipients) {
    let dispatchId: string | null = null;
    try {
      dispatchId = await reserveDispatch(deps.prisma, input, recipientId);
      if (!dispatchId) continue;
      const outcome = await deps.notifications.sendNotification({
        tenantId: input.tenantId,
        userId: recipientId,
        title: input.title,
        message: input.message,
        type: input.level === 'warning' ? 'warning' : 'info',
        channels: input.channels,
        data: {
          daysPastDue: input.daysPastDue,
          dunningLevel: input.level,
          dunningDispatchId: dispatchId,
        },
      });
      const sent = outcome === 'sent';
      await deps.prisma.dunning_dispatches.updateMany({
        where: {
          id: dispatchId,
          tenant_id: input.tenantId,
          status: 'dispatching',
        },
        data: {
          status: sent ? 'sent' : 'failed',
          sent_at: sent ? new Date() : null,
          last_error: sent ? null : `Delivery outcome: ${outcome}`,
          updated_at: new Date(),
        },
      });
    } catch (error) {
      // A deployment that cannot record dispatches cannot dispatch ANY of them
      // idempotently, so stop the whole episode rather than retrying every
      // recipient against the same absent table.
      if (error instanceof PendingMigrationException) throw error;
      if (dispatchId) {
        await deps.prisma.dunning_dispatches.updateMany({
          where: {
            id: dispatchId,
            tenant_id: input.tenantId,
            status: 'dispatching',
          },
          data: {
            status: 'failed',
            last_error: error instanceof Error ? error.message : String(error),
            updated_at: new Date(),
          },
        });
      }
      deps.logger.error(
        `Dunning ${input.level} delivery failed for ${recipientId}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}
