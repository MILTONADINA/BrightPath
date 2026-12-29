import {
  isOutboxRowRestricted,
  resolveOutboxBody,
} from './comm-dispatch-effect-authority.helper';
import { recheckOutboxRow } from './comm-outbox-recheck.helper';
import { claimOutboxRows } from './comm-outbox-transition.helper';
import { OUTBOX_LEASE_MS } from './comm-outbox-rules.helper';
import { segmentsUsedInPeriod } from '../sms/sms-budget.helper';
import { ACTOR, TENANT, type Row } from './comm-outbox-fake.spec-helper';
import {
  referenceFixture,
  CONVERSATION_REF,
  REQUEST,
} from './comm-dispatch-reference.spec-helper';

/**
 * features/feature-09 FR-023 "effect-time gate meaning": the period allowance holds
 * across a new period and concurrent workers, a send that may be counted twice never
 * suppresses a message, and every count stays inside the tenant. The acceptance
 * ledger here honours `where`, as the database does. No live provider or database is
 * claimed.
 */
type Fixture = Awaited<ReturnType<typeof referenceFixture>>;

const ROWS = 'BP-BLUEPRINT-0301-R02-AC-001 BP-BLUEPRINT-0478-R04-AC-001 FR-023';
const OTHER = '00000000-0000-4000-8000-000000000099';
const BEFORE_PERIOD = new Date('2001-01-01');
const PERIOD = {
  period_start: new Date('2002-01-01'),
  period_end: new Date('2999-01-01'),
};

interface LedgerWhere {
  tenant_id?: string;
  channel?: string;
  accepted_at: { gte: Date; lt: Date };
}

const acceptance = (tenantId = TENANT): Row => ({
  tenant_id: tenantId,
  channel: 'sms',
  segments: 1,
  accepted_at: new Date(),
});

function honourLedgerWhere(f: Fixture): void {
  f.prisma.communication_provider_acceptances = {
    create: jest.fn(async ({ data }: { data: Row }) => {
      f.acceptances.push({ accepted_at: new Date(), ...data });
      return data;
    }),
    aggregate: jest.fn(async ({ where }: { where: LedgerWhere }) => {
      const rows = f.acceptances.filter((row) => {
        const at = row.accepted_at as Date;
        return (
          (where.tenant_id === undefined ||
            row.tenant_id === where.tenant_id) &&
          (where.channel === undefined || row.channel === where.channel) &&
          at >= where.accepted_at.gte &&
          at < where.accepted_at.lt
        );
      });
      const segments = rows.reduce((n, row) => n + (row.segments as number), 0);
      return { _sum: { segments } };
    }),
  };
}

/** Two queued rows of one segment each, reserved under budget version 1. */
async function queued(): Promise<Fixture> {
  const f = await referenceFixture();
  honourLedgerWhere(f);
  await f.service.accept(TENANT, ACTOR, REQUEST);
  return f;
}

/** Budget versions are append-only: a change is always a newer version. */
function supersede(f: Fixture, over: Row): void {
  f.budgets[0] = { ...f.budgets[0], version: 2, ...over };
}

/** A new period that begins after both rows were queued. */
function newPeriod(f: Fixture, allowance: number): void {
  for (const row of f.outbox) row.created_at = BEFORE_PERIOD;
  supersede(f, { ...PERIOD, period_segment_allowance: allowance });
}

function markInFlight(row: Row): void {
  row.state = 'dispatching';
  row.lease_expires_at = new Date(Date.now() + OUTBOX_LEASE_MS);
}

async function drain(f: Fixture, send: () => Promise<void> = async () => {}) {
  const provider = {
    provider: 'sandbox',
    send: jest.fn(async () => {
      await send();
      return { accepted: true, providerReference: 'sandbox-ref' };
    }),
  };
  await (await f.worker(provider)).drain();
  return provider.send;
}

const claim = (f: Fixture) => claimOutboxRows(f.db, 50, new Date());

/**
 * Commits the first row's acceptance right after the first of the two reads the
 * count makes, whichever that is: the window a concurrent worker has.
 */
function settleBetweenReads(f: Fixture): void {
  type Read = { aggregate: (args: unknown) => Promise<unknown> };
  let settled = false;
  for (const name of ['comm_outbox', 'communication_provider_acceptances']) {
    const table = f.prisma[name] as Read;
    const read = table.aggregate;
    table.aggregate = async (args) => {
      const result = await read(args);
      if (!settled) {
        settled = true;
        f.outbox[0].state = 'accepted';
        f.acceptances.push(acceptance());
      }
      return result;
    };
  }
}

describe('dispatch effect-time allowance across a new period', () => {
  it(`${ROWS} sends no more than a new period's allowance when the provider response is lost`, async () => {
    const f = await queued();
    newPeriod(f, 1);

    const send = await drain(f, async () => {
      throw new Error('connection lost after the request');
    });

    expect(send).toHaveBeenCalledTimes(1);
  });

  it(`${ROWS} counts an indeterminate row queued before the new period`, async () => {
    const f = await queued();
    newPeriod(f, 1);
    f.outbox[0].state = 'indeterminate';

    const send = await drain(f);

    expect(send).not.toHaveBeenCalled();
    expect([f.outbox[1].state, f.outbox[1].suppression_reason]).toEqual([
      'suppressed',
      'BUDGET_NOT_CURRENT',
    ]);
  });

  it(`${ROWS} lets two workers holding one row each send no more than the allowance`, async () => {
    const f = await queued();
    newPeriod(f, 1);
    const rows = await claim(f);
    expect(rows).toHaveLength(2);

    const checks = await Promise.all(
      rows.map((row) => recheckOutboxRow(f.db, row, new Date())),
    );

    expect(checks.filter((check) => check.ok).length).toBeLessThanOrEqual(1);
  });
});

describe('dispatch effect-time count with a send in flight', () => {
  it(`${ROWS} requeues a row refused only by an in-flight send and sends it once that row settles`, async () => {
    const f = await queued();
    supersede(f, { period_segment_allowance: 2 });
    markInFlight(f.outbox[0]);
    f.acceptances.push(acceptance());
    const started = Date.now();

    expect(await drain(f)).not.toHaveBeenCalled();
    expect([f.outbox[1].state, f.outbox[1].suppression_reason]).toEqual([
      'queued',
      null,
    ]);
    expect((f.outbox[1].not_before as Date).getTime()).toBeGreaterThanOrEqual(
      started + OUTBOX_LEASE_MS,
    );
    expect(f.audit.at(-1)).toMatchObject({
      changes: { state: 'queued', reason: 'BUDGET_IN_FLIGHT_DEFERRED' },
    });

    f.outbox[0].state = 'accepted';
    f.outbox[1].not_before = null;
    expect(await drain(f)).toHaveBeenCalledTimes(1);
    expect(f.outbox[1].state).toBe('accepted');
  });

  it(`${ROWS} suppresses the requeued row when the settled send leaves no room`, async () => {
    const f = await queued();
    supersede(f, { period_segment_allowance: 1 });
    markInFlight(f.outbox[0]);

    expect(await drain(f)).not.toHaveBeenCalled();
    expect(f.outbox[1].state).toBe('queued');

    f.outbox[0].state = 'accepted';
    f.acceptances.push(acceptance());
    f.outbox[1].not_before = null;
    expect(await drain(f)).not.toHaveBeenCalled();
    expect([f.outbox[1].state, f.outbox[1].suppression_reason]).toEqual([
      'suppressed',
      'BUDGET_NOT_CURRENT',
    ]);
  });

  it(`${ROWS} counts a row that settles while the effect-time count is read`, async () => {
    const f = await queued();
    supersede(f, { period_segment_allowance: 1 });
    const [, second] = await claim(f);
    markInFlight(f.outbox[0]);
    settleBetweenReads(f);

    const check = await recheckOutboxRow(f.db, second, new Date());

    expect(check).toEqual({ ok: false, reason: 'BUDGET_NOT_CURRENT' });
  });

  it(`${ROWS} counts a row that settles while the reservation count is read`, async () => {
    const f = await queued();
    markInFlight(f.outbox[0]);
    settleBetweenReads(f);

    const used = await segmentsUsedInPeriod(f.db, TENANT, PERIOD);

    expect(used).toBeGreaterThanOrEqual(2);
  });
});

describe('dispatch effect-time tenant and school predicates', () => {
  /** Another tenant's rows and acceptances, which no count here may read. */
  function addForeign(f: Fixture): void {
    for (const state of ['queued', 'dispatching', 'indeterminate']) {
      f.outbox.push({
        ...f.outbox[1],
        id: `foreign-${state}`,
        tenant_id: OTHER,
        state,
        lease_expires_at: new Date(Date.now() + OUTBOX_LEASE_MS),
      });
    }
    f.acceptances.push(acceptance(OTHER));
  }

  it(`${ROWS} counts only this tenant's reservations and acceptances in a period`, async () => {
    const f = await queued();
    f.acceptances.push(acceptance());
    addForeign(f);

    await expect(segmentsUsedInPeriod(f.db, TENANT, PERIOD)).resolves.toBe(3);
  });

  it(`${ROWS} never suppresses a row because of another tenant's segments`, async () => {
    const f = await queued();
    supersede(f, { period_segment_allowance: 2 });
    const [, second] = await claim(f);
    addForeign(f);

    await expect(
      recheckOutboxRow(f.db, second, new Date()),
    ).resolves.toMatchObject({ ok: true });
  });

  it(`${ROWS} requeues, not suppresses, when only this tenant's in-flight send overflows`, async () => {
    const f = await queued();
    supersede(f, { period_segment_allowance: 2 });
    const [, second] = await claim(f);
    markInFlight(f.outbox[0]);
    f.acceptances.push(acceptance());
    addForeign(f);

    const check = await recheckOutboxRow(f.db, second, new Date());

    expect(check).toMatchObject({ ok: false, deferUntil: expect.any(Date) });
  });

  it(`${ROWS} reads the accepted message behind a send restriction only in its tenant and school`, async () => {
    const f = await queued();
    const [row] = await claim(f);
    f.restrictions.push({
      tenant_id: TENANT,
      scope: 'conversation_send',
      subject_id: ACTOR,
      conversation_id: CONVERSATION_REF,
      message_id: 'reported-message',
      report_id: 'report',
      step_id: 'step',
      starts_at: new Date(0),
      expires_at: new Date('2999-01-01'),
    });
    f.steps.push({
      tenant_id: TENANT,
      report_id: 'report',
      id: 'step',
      seq: 1,
      kind: 'RESTRICTION',
    });
    const own = { ...f.messages[0] };
    const restricted = () => isOutboxRowRestricted(f.db, row, new Date());

    await expect(restricted()).resolves.toBe(true);
    f.messages[0] = { ...own, tenant_id: OTHER };
    await expect(restricted()).resolves.toBe(false);
    f.messages[0] = { ...own, organization_id: OTHER };
    await expect(restricted()).resolves.toBe(false);
  });

  it(`${ROWS} reads the queued body only from the accepted message of its tenant and school`, async () => {
    const f = await queued();
    const [row] = await claim(f);
    const own = { ...f.messages[0] };
    const body = () => resolveOutboxBody(f.db, row);

    await expect(body()).resolves.toBe('Meeting tomorrow');
    f.messages[0] = { ...own, tenant_id: OTHER };
    await expect(body()).resolves.toBeNull();
    f.messages[0] = { ...own, organization_id: OTHER };
    await expect(body()).resolves.toBeNull();
  });
});
