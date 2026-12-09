import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Test } from '@nestjs/testing';
import { emitSupportElevationStartedAlert } from './security-principal-threat.helper';
import {
  SupportElevationAlertDelivery,
  SUPPORT_ALERT_MAX_ATTEMPTS,
  SUPPORT_ALERT_TIMEOUT_MS,
  type SupportElevationAlert,
  type SupportElevationAlertRecord,
  type SupportElevationAlertReceipt,
  type SupportElevationAlertStore,
} from './support-elevation-alert.port';

const SESSION = '123e4567-e89b-42d3-a456-426614174000';
const EXPIRY = new Date('2026-12-08T12:00:00.000Z');
const EVENT: SupportElevationAlert = {
  event: 'support_elevation.started',
  alert: true,
  session: SESSION,
  expires_at: EXPIRY.toISOString(),
};
const EVENT_ID = `support_elevation.started:${SESSION}`;

/** Real local persistence, NOT a production DB/ADR-003 adapter. All journal
 * operations are synchronous inside one JS process; claim is indivisible here.
 * Reconstructing this adapter reloads bytes, not an in-memory dispatcher map.
 */
class SyntheticFileJournal implements SupportElevationAlertStore {
  constructor(private readonly file: string) {}

  read(): SupportElevationAlertRecord | null {
    return JSON.parse(
      readFileSync(this.file, 'utf8'),
    ) as SupportElevationAlertRecord | null;
  }

  private write(record: SupportElevationAlertRecord): void {
    writeFileSync(this.file, JSON.stringify(record));
  }

  putIfAbsent(eventId: string, event: SupportElevationAlert): Promise<void> {
    const previous = this.read();
    if (previous && JSON.stringify(previous.event) !== JSON.stringify(event)) {
      return Promise.reject(new Error('event identity conflict'));
    }
    if (!previous) {
      this.write({
        eventId,
        event,
        status: 'pending',
        attempts: 0,
        nextAttemptAt: 0,
        receipt: null,
      });
    }
    return Promise.resolve();
  }

  claim(
    eventId: string,
    now: number,
  ): Promise<SupportElevationAlertRecord | null> {
    const record = this.read();
    if (
      !record ||
      record.eventId !== eventId ||
      record.status === 'delivered' ||
      record.attempts >= SUPPORT_ALERT_MAX_ATTEMPTS ||
      record.nextAttemptAt > now
    ) {
      return Promise.resolve(null);
    }
    const claimed = {
      ...record,
      attempts: record.attempts + 1,
      nextAttemptAt: now + 2 ** record.attempts * 2_000,
    };
    this.write(claimed);
    return Promise.resolve(claimed);
  }

  acknowledge(
    eventId: string,
    attempt: number,
    receipt: SupportElevationAlertReceipt,
  ): Promise<void> {
    const record = this.read();
    if (!record || record.eventId !== eventId || record.attempts !== attempt) {
      return Promise.reject(new Error('stale claim'));
    }
    this.write({ ...record, status: 'delivered', receipt });
    return Promise.resolve();
  }

  get(eventId: string): Promise<SupportElevationAlertRecord | null> {
    const record = this.read();
    return Promise.resolve(record?.eventId === eventId ? record : null);
  }
}

describe('P05-N19-ALERT-001 / ADR-003 RT-AC-001,005,007,008,009 local delivery seam', () => {
  let directory: string;
  let file: string;
  let store: SyntheticFileJournal;
  let now: number;
  const logger = { warn: jest.fn() };
  const received = new Map<string, SupportElevationAlertReceipt>();
  const accept = (
    eventId: string,
    _event: SupportElevationAlert,
    _signal: AbortSignal,
  ) => {
    const receipt = received.get(eventId) ?? {
      eventId,
      receiptId: 'synthetic-receipt-1',
    };
    received.set(eventId, receipt);
    return Promise.resolve(receipt);
  };
  const receiver = { deliver: jest.fn(accept) };
  const dispatcher = () =>
    new SupportElevationAlertDelivery(store, receiver, () => now);
  const emit = (delivery = dispatcher()) =>
    emitSupportElevationStartedAlert(logger, SESSION, EXPIRY, delivery);

  beforeEach(() => {
    directory = mkdtempSync(join(__dirname, '.p05-n19-'));
    file = join(directory, 'synthetic-journal.json');
    writeFileSync(file, 'null');
    store = new SyntheticFileJournal(file);
    now = Date.parse('2026-12-08T11:00:00.000Z');
    received.clear();
    jest.clearAllMocks();
    receiver.deliver.mockReset().mockImplementation(accept);
  });

  afterEach(() => {
    jest.useRealTimers();
    rmSync(file);
    rmSync(directory, { recursive: true });
  });

  it('a log alone is pending, never a receiver receipt or durable delivery', async () => {
    await expect(
      emitSupportElevationStartedAlert(logger, SESSION, EXPIRY),
    ).resolves.toEqual({ status: 'pending', eventId: EVENT_ID });
    expect(logger.warn).toHaveBeenCalledTimes(1);
    expect(JSON.parse(String(logger.warn.mock.calls[0][0]))).toEqual({
      ...EVENT,
    });
    expect(receiver.deliver).not.toHaveBeenCalled();
    expect(store.read()).toBeNull();
  });

  it('injects persistence and a synthetic receiver; delivered requires a stored matching receipt', async () => {
    const module = await Test.createTestingModule({
      providers: [
        { provide: 'N19_STORE', useValue: store },
        { provide: 'N19_RECEIVER', useValue: receiver },
        {
          provide: SupportElevationAlertDelivery,
          inject: ['N19_STORE', 'N19_RECEIVER'],
          useFactory: (
            journal: SupportElevationAlertStore,
            recipient: typeof receiver,
          ) => new SupportElevationAlertDelivery(journal, recipient, () => now),
        },
      ],
    }).compile();
    try {
      await expect(
        emit(module.get(SupportElevationAlertDelivery)),
      ).resolves.toEqual({ status: 'delivered', eventId: EVENT_ID });
      expect(store.read()).toMatchObject({
        status: 'delivered',
        attempts: 1,
        receipt: { eventId: EVENT_ID, receiptId: 'synthetic-receipt-1' },
      });
      expect(receiver.deliver).toHaveBeenCalledWith(
        EVENT_ID,
        EVENT,
        expect.any(AbortSignal),
      );
      expect(Object.keys(store.read()?.event ?? {}).sort()).toEqual([
        'alert',
        'event',
        'expires_at',
        'session',
      ]);
    } finally {
      await module.close();
    }
  });

  it('persists pending during outage, reloads it in a new dispatcher, and retries only when due', async () => {
    receiver.deliver.mockRejectedValueOnce(
      new Error('synthetic unavailable: learner-name must not be retained'),
    );
    await expect(emit()).resolves.toEqual({
      status: 'pending',
      eventId: EVENT_ID,
    });
    expect(store.read()).toMatchObject({
      status: 'pending',
      attempts: 1,
      receipt: null,
    });
    store = new SyntheticFileJournal(file);
    await expect(emit()).resolves.toEqual({
      status: 'pending',
      eventId: EVENT_ID,
    });
    expect(receiver.deliver).toHaveBeenCalledTimes(1);
    now += 2_000;
    await expect(emit()).resolves.toEqual({
      status: 'delivered',
      eventId: EVENT_ID,
    });
    expect(store.read()).toMatchObject({ attempts: 2, status: 'delivered' });
    expect(readFileSync(file, 'utf8')).not.toContain('learner-name');
  });

  it('deduplicates concurrent dispatchers and a replay after journal reload', async () => {
    await expect(Promise.all([emit(), emit()])).resolves.toContainEqual({
      status: 'delivered',
      eventId: EVENT_ID,
    });
    store = new SyntheticFileJournal(file);
    await expect(emit()).resolves.toEqual({
      status: 'delivered',
      eventId: EVENT_ID,
    });
    expect(receiver.deliver).toHaveBeenCalledTimes(1);
    expect(received.size).toBe(1);
  });

  it('deduplicates receiver acceptance after a lost acknowledgement; no premature delivered state', async () => {
    const acknowledge = jest
      .spyOn(store, 'acknowledge')
      .mockRejectedValueOnce(new Error('synthetic receipt write failed'));
    await expect(emit()).resolves.toEqual({
      status: 'pending',
      eventId: EVENT_ID,
    });
    expect(store.read()?.status).toBe('pending');
    now += 2_000;
    await expect(emit()).resolves.toEqual({
      status: 'delivered',
      eventId: EVENT_ID,
    });
    expect(acknowledge).toHaveBeenCalledTimes(2);
    expect(receiver.deliver).toHaveBeenCalledTimes(2);
    expect(received.size).toBe(1);
  });

  it('rejects mismatched and empty receipts, and exhausts a finite retry budget without claiming delivery', async () => {
    receiver.deliver.mockResolvedValueOnce({
      eventId: 'other-event',
      receiptId: 'synthetic-receipt',
    });
    receiver.deliver.mockResolvedValueOnce({
      eventId: EVENT_ID,
      receiptId: '',
    });
    receiver.deliver.mockRejectedValueOnce(new Error('synthetic outage'));
    for (let attempt = 0; attempt < SUPPORT_ALERT_MAX_ATTEMPTS; attempt += 1) {
      await expect(emit()).resolves.toEqual({
        status: 'pending',
        eventId: EVENT_ID,
      });
      now += 60_000;
    }
    await expect(emit()).resolves.toEqual({
      status: 'pending',
      eventId: EVENT_ID,
    });
    expect(receiver.deliver).toHaveBeenCalledTimes(SUPPORT_ALERT_MAX_ATTEMPTS);
    expect(store.read()).toMatchObject({
      status: 'pending',
      attempts: SUPPORT_ALERT_MAX_ATTEMPTS,
      receipt: null,
    });
  });

  it('bounds a hung receiver, aborts its attempt, and ignores a late receipt', async () => {
    jest.useFakeTimers();
    let lateReceipt:
      ((receipt: SupportElevationAlertReceipt) => void) | undefined;
    receiver.deliver.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          lateReceipt = resolve;
        }),
    );
    const pending = emit();
    await jest.advanceTimersByTimeAsync(SUPPORT_ALERT_TIMEOUT_MS);
    await expect(pending).resolves.toEqual({
      status: 'pending',
      eventId: EVENT_ID,
    });
    expect(receiver.deliver.mock.calls[0][2].aborted).toBe(true);
    lateReceipt?.({ eventId: EVENT_ID, receiptId: 'too-late' });
    await Promise.resolve();
    expect(store.read()?.status).toBe('pending');
  });

  it.each([null, 123, {}, undefined])(
    'rejects a non-string receiver receipt id (%j)',
    async (receiptId) => {
      const malformed = JSON.parse(
        JSON.stringify({ eventId: EVENT_ID, receiptId }),
      ) as SupportElevationAlertReceipt;
      receiver.deliver.mockResolvedValueOnce(malformed);
      await expect(emit()).resolves.toEqual({
        status: 'pending',
        eventId: EVENT_ID,
      });
      expect(store.read()).toMatchObject({ status: 'pending', receipt: null });
    },
  );

  it('never dispatches without persistence and never turns a persistence error into delivery', async () => {
    const put = jest
      .spyOn(store, 'putIfAbsent')
      .mockRejectedValueOnce(new Error('synthetic store down'));
    await expect(emit()).resolves.toEqual({
      status: 'pending',
      eventId: EVENT_ID,
    });
    expect(put).toHaveBeenCalledTimes(1);
    expect(receiver.deliver).not.toHaveBeenCalled();
    expect(store.read()).toBeNull();
  });

  it('does not overwrite a stable event identity with a changed expiry', async () => {
    await expect(emit()).resolves.toEqual({
      status: 'delivered',
      eventId: EVENT_ID,
    });
    await expect(
      emitSupportElevationStartedAlert(
        logger,
        SESSION,
        new Date(EXPIRY.getTime() + 1_000),
        dispatcher(),
      ),
    ).resolves.toEqual({ status: 'pending', eventId: EVENT_ID });
    expect(store.read()?.event).toEqual(EVENT);
    expect(receiver.deliver).toHaveBeenCalledTimes(1);
  });

  it.each([undefined, '', 'x'.repeat(129), 'learner@example.test\nforged'])(
    'refuses an absent or unbounded audit reference (%s)',
    async (session) => {
      await expect(
        emitSupportElevationStartedAlert(logger, session, EXPIRY, dispatcher()),
      ).resolves.toEqual({ status: 'pending', eventId: null });
      expect(receiver.deliver).not.toHaveBeenCalled();
      expect(store.read()).toBeNull();
      expect(JSON.stringify(logger.warn.mock.calls)).not.toContain(
        'learner@example.test',
      );
    },
  );
});
