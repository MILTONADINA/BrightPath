import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';

/**
 * Grant notification delivery (FEATURE-30 FR-012). Delivery is a separate fact
 * from the grant: a failed notification leaves the grant active and records
 * the failure, and a sent notification never means the recipient accepted or
 * used the authority. Real providers belong to feature 09; this file only
 * talks to an adapter port.
 */

export const PRINCIPAL_GRANT_NOTIFIER = Symbol('PRINCIPAL_GRANT_NOTIFIER');

export interface GrantNotification {
  tenantId: string;
  organizationId: string | null;
  grantId: string;
  principalId: string;
}

export interface PrincipalGrantNotifier {
  readonly channel: string;
  notifyGrantIssued(notification: GrantNotification): Promise<void>;
}

/** Default adapter: no provider is wired, so every delivery records a typed failure. */
@Injectable()
export class UnconfiguredGrantNotifier implements PrincipalGrantNotifier {
  readonly channel = 'unconfigured';
  notifyGrantIssued(): Promise<void> {
    return Promise.reject(new Error('NOTIFIER_NOT_CONFIGURED'));
  }
}

export type GrantDeliveryState = 'PENDING' | 'SENT' | 'FAILED';

export interface GrantDeliveryView {
  id: string;
  grant_id: string;
  channel: string;
  state: GrantDeliveryState;
  failure_code: string | null;
  attempted_at: Date | null;
}

type DeliveryClient = Pick<Prisma.TransactionClient, 'access_grant_deliveries'>;

const logger = new Logger('PrincipalGrantDelivery');

function failureCode(error: unknown): string {
  const message = error instanceof Error ? error.message : '';
  return /^[A-Z_]{3,64}$/.test(message) ? message : 'PROVIDER_FAILED';
}

/**
 * Records a PENDING delivery, calls the adapter, then records SENT or FAILED.
 * Never throws for a provider failure and never touches the grant row.
 */
export async function deliverGrantNotification(
  client: DeliveryClient,
  notifier: PrincipalGrantNotifier,
  notification: GrantNotification,
): Promise<GrantDeliveryView> {
  const pending = await client.access_grant_deliveries.create({
    data: {
      tenant_id: notification.tenantId,
      organization_id: notification.organizationId,
      grant_id: notification.grantId,
      channel: notifier.channel,
      state: 'PENDING',
    },
  });
  let state: GrantDeliveryState = 'SENT';
  let code: string | null = null;
  try {
    await notifier.notifyGrantIssued(notification);
  } catch (error) {
    state = 'FAILED';
    code = failureCode(error);
    logger.warn(`grant notification failed: ${code}`);
  }
  const updated = await client.access_grant_deliveries.updateMany({
    where: {
      id: pending.id,
      tenant_id: notification.tenantId,
      organization_id: notification.organizationId,
    },
    data: {
      state,
      failure_code: code,
      attempted_at: new Date(),
      updated_at: new Date(),
    },
  });
  return {
    id: pending.id,
    grant_id: notification.grantId,
    channel: notifier.channel,
    state: updated.count === 1 ? state : 'PENDING',
    failure_code: code,
    attempted_at: new Date(),
  };
}

/** Delivery facts for one grant, newest first, bounded. */
export async function listGrantDeliveries(
  client: DeliveryClient,
  tenantId: string,
  organizationId: string | null,
  grantId: string,
): Promise<GrantDeliveryView[]> {
  const rows = await client.access_grant_deliveries.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      grant_id: grantId,
    },
    orderBy: { created_at: 'desc' },
    take: 20,
  });
  return rows.map((r) => ({
    id: r.id,
    grant_id: r.grant_id,
    channel: r.channel,
    state: r.state as GrantDeliveryState,
    failure_code: r.failure_code,
    attempted_at: r.attempted_at,
  }));
}
