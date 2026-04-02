import { Injectable, Logger } from '@nestjs/common';
import { Subject, Observable } from 'rxjs';
import { filter, map } from 'rxjs/operators';

/**
 * Event types that can be streamed to portal clients via SSE.
 */
export type SseEventType =
  | 'new_notification'
  | 'new_message'
  | 'attendance_update'
  | 'grade_posted';

export interface SseEvent {
  /** Event type discriminator */
  type: SseEventType;
  /** Tenant scope — clients only receive events for their own tenant */
  tenantId: string;
  /** Optional target user — if set, only that user receives the event */
  userId?: string;
  /** Arbitrary event payload */
  data: Record<string, unknown>;
}

interface ConnectedClient {
  userId: string;
  tenantId: string;
}

/**
 * Manages connected SSE clients and broadcasts events scoped by tenant.
 *
 * Design notes:
 * - Uses RxJS Subject as the internal event bus (no external dependency).
 * - Each client subscribes to a filtered Observable that only emits events
 *   matching their tenant_id (and optionally their userId).
 * - Heartbeat events are NOT managed here — the controller sends them via interval().
 */
@Injectable()
export class EventsService {
  private readonly logger = new Logger(EventsService.name);

  /** Central event bus */
  private readonly eventBus = new Subject<SseEvent>();

  /** Track connected clients for logging/metrics (not strictly required for delivery) */
  private readonly clients = new Map<string, ConnectedClient>();

  /**
   * Register a connected client and return a filtered Observable of SSE events.
   */
  subscribe(
    clientId: string,
    userId: string,
    tenantId: string,
  ): Observable<MessageEvent> {
    this.clients.set(clientId, { userId, tenantId });
    this.logger.log(
      `Client connected: ${clientId} (user=${userId}, tenant=${tenantId}). Total: ${this.clients.size}`,
    );

    return this.eventBus.asObservable().pipe(
      // Only deliver events that belong to the same tenant
      filter((event) => event.tenantId === tenantId),
      // If the event targets a specific user, only deliver to that user
      filter((event) => !event.userId || event.userId === userId),
      // Map to the MessageEvent shape expected by NestJS Sse()
      map(
        (event) =>
          ({
            data: JSON.stringify({
              type: event.type,
              payload: event.data,
              timestamp: new Date().toISOString(),
            }),
          }) as MessageEvent,
      ),
    );
  }

  /**
   * Remove a client when the SSE connection closes.
   */
  unsubscribe(clientId: string): void {
    this.clients.delete(clientId);
    this.logger.log(
      `Client disconnected: ${clientId}. Total: ${this.clients.size}`,
    );
  }

  /**
   * Broadcast an event to all connected clients in the given tenant.
   * Called by other services (notifications, messages, attendance, grades).
   */
  emit(event: SseEvent): void {
    this.eventBus.next(event);
    this.logger.debug(
      `Event emitted: ${event.type} for tenant=${event.tenantId}${event.userId ? ` user=${event.userId}` : ''}`,
    );
  }

  /**
   * Convenience helpers for common event types.
   */
  emitNotification(
    tenantId: string,
    userId: string,
    data: Record<string, unknown>,
  ): void {
    this.emit({ type: 'new_notification', tenantId, userId, data });
  }

  emitMessage(
    tenantId: string,
    userId: string,
    data: Record<string, unknown>,
  ): void {
    this.emit({ type: 'new_message', tenantId, userId, data });
  }

  emitAttendanceUpdate(
    tenantId: string,
    data: Record<string, unknown>,
  ): void {
    this.emit({ type: 'attendance_update', tenantId, data });
  }

  emitGradePosted(
    tenantId: string,
    userId: string,
    data: Record<string, unknown>,
  ): void {
    this.emit({ type: 'grade_posted', tenantId, userId, data });
  }

  /**
   * Get the number of currently connected clients (for health/metrics).
   */
  getClientCount(): number {
    return this.clients.size;
  }
}
