/**
 * P05-N19-ALERT-001; ADR-003 RT-AC-001/005/007/008/009.
 * Injectable local delivery/receipt seam, NOT an activated production outbox.
 * Production binding must commit the start and event atomically through ADR-003.
 */
export const SUPPORT_ALERT_MAX_ATTEMPTS = 3;
export const SUPPORT_ALERT_TIMEOUT_MS = 1_000;
const OPAQUE_REFERENCE = /^[A-Za-z0-9_-]{1,128}$/;

export interface SupportElevationAlert {
  readonly event: 'support_elevation.started';
  readonly alert: true;
  readonly session: string;
  readonly expires_at: string;
}

export interface SupportElevationAlertReceipt {
  readonly eventId: string;
  readonly receiptId: string;
}

export interface SupportElevationAlertRecord {
  readonly eventId: string;
  readonly event: SupportElevationAlert;
  readonly status: 'pending' | 'delivered';
  readonly attempts: number;
  readonly nextAttemptAt: number;
  readonly receipt: SupportElevationAlertReceipt | null;
}

export interface SupportElevationAlertResult {
  readonly status: 'pending' | 'delivered';
  readonly eventId: string | null;
}

/** All methods require bounded adapter I/O. Identity conflicts must reject.
 * putIfAbsent persists before dispatch; it never overwrites an existing event.
 * claim atomically increments attempts, refuses delivered/not-due/exhausted work
 * (max 3), and sets a lease/backoff of 2s, 4s, 8s, longer than the 1s attempt.
 * acknowledge is a compare-and-set on the claim's attempt, and persists only a
 * matching receipt. get reads authoritative state, including after restart.
 * A failed write must not be reported as success. No process-local production
 * implementation is supplied; the file journal in the spec is synthetic only.
 */
export interface SupportElevationAlertStore {
  putIfAbsent(eventId: string, event: SupportElevationAlert): Promise<void>;
  claim(
    eventId: string,
    now: number,
  ): Promise<SupportElevationAlertRecord | null>;
  acknowledge(
    eventId: string,
    attempt: number,
    receipt: SupportElevationAlertReceipt,
  ): Promise<void>;
  get(eventId: string): Promise<SupportElevationAlertRecord | null>;
}

/** Receiver must deduplicate by stable eventId, including an acceptance whose
 * reply was lost. A receipt acknowledges receiver acceptance, NOT human action.
 * Honor abort; no network or actual recipient is selected by this interface.
 */
export interface SupportElevationAlertReceiver {
  deliver(
    eventId: string,
    event: SupportElevationAlert,
    signal: AbortSignal,
  ): Promise<SupportElevationAlertReceipt>;
}

export function supportElevationStartedEvent(
  session: string | undefined,
  expiresAt: Date,
): SupportElevationAlert | null {
  if (
    !session ||
    !OPAQUE_REFERENCE.test(session) ||
    !Number.isFinite(expiresAt.getTime())
  )
    return null;
  return Object.freeze({
    event: 'support_elevation.started',
    alert: true,
    session,
    expires_at: expiresAt.toISOString(),
  });
}

/** No hidden timer loop, sweep, recipient default, authority grant or route.
 * Each call attempts at most one due event. Pending work remains in the store
 * on outage, exhausted retry budget, unbound receiver or failed receipt write.
 */
export class SupportElevationAlertDelivery {
  constructor(
    private readonly store: SupportElevationAlertStore,
    private readonly receiver: SupportElevationAlertReceiver,
    private readonly clock: () => number = Date.now,
  ) {}

  async deliver(
    input: SupportElevationAlert,
  ): Promise<SupportElevationAlertResult> {
    const event = supportElevationStartedEvent(
      input.session,
      new Date(input.expires_at),
    );
    if (!event) return { status: 'pending', eventId: null };
    const eventId = `${event.event}:${event.session}`;
    const pending: SupportElevationAlertResult = { status: 'pending', eventId };
    try {
      await this.store.putIfAbsent(eventId, event);
      const claim = await this.store.claim(eventId, this.clock());
      if (claim) {
        const receipt = await this.receive(eventId, event);
        if (!this.matches(receipt, eventId)) return pending;
        // Persist only the closed receipt projection, never receiver metadata.
        await this.store.acknowledge(eventId, claim.attempts, {
          eventId,
          receiptId: receipt.receiptId,
        });
      }
      const stored = await this.store.get(eventId);
      return stored?.status === 'delivered' &&
        this.matches(stored.receipt, eventId)
        ? { status: 'delivered', eventId }
        : pending;
    } catch {
      // No provider error/payload is logged or stored. Failure is not delivery.
      return pending;
    }
  }

  private matches(
    receipt: SupportElevationAlertReceipt | null,
    eventId: string,
  ): receipt is SupportElevationAlertReceipt {
    return (
      receipt?.eventId === eventId &&
      typeof receipt.receiptId === 'string' &&
      OPAQUE_REFERENCE.test(receipt.receiptId)
    );
  }

  private async receive(
    eventId: string,
    event: SupportElevationAlert,
  ): Promise<SupportElevationAlertReceipt | null> {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const deadline = new Promise<null>((resolve) => {
      timer = setTimeout(() => {
        controller.abort();
        resolve(null);
      }, SUPPORT_ALERT_TIMEOUT_MS);
    });
    try {
      return await Promise.race([
        this.receiver.deliver(eventId, event, controller.signal),
        deadline,
      ]);
    } finally {
      clearTimeout(timer);
    }
  }
}
