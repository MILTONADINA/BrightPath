import { OpsSignalEmitterService } from './ops-signal-emitter.service';
import { validateSignalInventory } from './ops-signal-inventory.helper';
import { OpsSignalsService } from './ops-signals.service';
import { cohortProfilesPrismaDouble } from './testing/cohort-profiles-prisma.fixture';
import type { CohortProfilesApproveSignalInventoryDto } from './dto/cohort-profiles-signals.dto';

/**
 * Feature 08 FR-004 (BP-OPS-SIGNAL-001, BP-OPS-SIGNAL-AC-001): the real
 * inventory validator, emitter, redactor, retention and state helpers and the
 * read service run end to end; only the Prisma delegates are doubled.
 */
const SHA = 'abc1234';
const DAY_MS = 24 * 60 * 60 * 1000;
const OPAQUE = '11111111-1111-4111-8111-111111111111';

const dto = (
  over: Partial<CohortProfilesApproveSignalInventoryDto> = {},
): CohortProfilesApproveSignalInventoryDto => ({
  intent_id: 'inv-1',
  inventory_type: 'OPERATIONS',
  journey: 'login',
  signal_name: 'login_outcome',
  unit: 'milliseconds',
  outcome_values: ['requested', 'accepted', 'succeeded', 'failed'],
  fields: [{ name: 'tenant_ref', transform: 'OPAQUE_ID' }],
  labels: [{ name: 'channel', allowed_values: ['web', 'native'] }],
  retention_class: 'ops-telemetry',
  retention_days: 30,
  alert_owner: 'on-call-operator',
  runbook_ref: 'runbooks/login.md',
  missing_signal_after_seconds: 900,
  ...over,
});

describe('BP-OPS-SIGNAL-001 FR-004', () => {
  const saved = process.env.BRIGHTPATH_RELEASE_SHA;
  beforeEach(() => {
    process.env.BRIGHTPATH_RELEASE_SHA = SHA;
  });
  afterEach(() => {
    if (saved === undefined) delete process.env.BRIGHTPATH_RELEASE_SHA;
    else process.env.BRIGHTPATH_RELEASE_SHA = saved;
  });

  it('BP-OPS-SIGNAL-001 FR-004: one approved signal has the right unit and outcome, drops PII/secret/unbounded input, expires by its inventory retention, reports a missing signal as alerting with owner and runbook, and never borrows another inventory', async () => {
    // 1. PII / secret / cardinality mutations are refused at approval.
    for (const bad of ['user_email', 'client_ip', 'auth_token', 'phone']) {
      expect(
        validateSignalInventory(
          dto({ fields: [{ name: bad, transform: 'OPAQUE_ID' }] }),
        ),
      ).toEqual({ code: 'FIELD_UNAPPROVED', name: bad });
    }
    expect(
      validateSignalInventory(
        dto({ labels: [{ name: 'route', allowed_values: [] }] }),
      ),
    ).toEqual({ code: 'CARDINALITY_UNBOUNDED', name: 'route' });
    expect(
      validateSignalInventory(
        dto({ labels: [{ name: 'tenant_id', allowed_values: ['x'] }] }),
      ),
    ).toEqual({ code: 'CARDINALITY_UNBOUNDED', name: 'tenant_id' });
    expect(validateSignalInventory(dto())).toBeNull();

    // 2. Emission against the approved OPERATIONS inventory.
    const prisma = cohortProfilesPrismaDouble();
    const approved = dto();
    prisma.signal_inventories.findFirst.mockResolvedValue({
      id: 'inv-row',
      outcome_values: approved.outcome_values,
      fields: approved.fields,
      labels: approved.labels,
      retention_days: 30,
    });
    const emitter = new OpsSignalEmitterService(prisma as never);

    const before = Date.now();
    await expect(
      emitter.emit('login', 'login_outcome', {
        outcome: 'succeeded',
        value: 120,
        labels: { channel: 'web' },
        fields: { tenant_ref: OPAQUE },
        artifact_sha: SHA,
      }),
    ).resolves.toEqual({ accepted: true });
    const row = prisma.operational_signal_events.create.mock.calls[0][0].data;
    expect(row).toMatchObject({
      inventory_id: 'inv-row',
      outcome: 'succeeded',
      labels: { channel: 'web' },
      fields: { tenant_ref: OPAQUE },
      artifact_sha: SHA,
    });
    expect(Number(row.value)).toBe(120);
    // retention follows the inventory's 30 days, not a fixed default
    expect(row.expires_at.getTime() - row.observed_at.getTime()).toBe(
      30 * DAY_MS,
    );
    expect(row.observed_at.getTime()).toBeGreaterThanOrEqual(before);

    // seeded raw email, token, unbounded label value, wrong outcome and a
    // foreign artifact each drop the event with a reason only
    const mutations: [Record<string, unknown>, string][] = [
      [
        {
          outcome: 'succeeded',
          fields: { tenant_ref: OPAQUE, user_email: 'a@b.co' },
          artifact_sha: SHA,
        },
        'FIELD_UNAPPROVED',
      ],
      [
        {
          outcome: 'succeeded',
          fields: { tenant_ref: 'a@b.co' },
          artifact_sha: SHA,
        },
        'FIELD_UNAPPROVED',
      ],
      [
        {
          outcome: 'succeeded',
          labels: { channel: 'a@b.co' },
          artifact_sha: SHA,
        },
        'CARDINALITY_UNBOUNDED',
      ],
      [{ outcome: 'green', artifact_sha: SHA }, 'OUTCOME_UNAPPROVED'],
      [{ outcome: 'succeeded', artifact_sha: 'deadbee' }, 'ARTIFACT_MISMATCH'],
    ];
    for (const [emission, reason] of mutations) {
      await expect(
        emitter.emit('login', 'login_outcome', emission as never),
      ).resolves.toEqual({ accepted: false, reason });
    }
    expect(prisma.operational_signal_events.create).toHaveBeenCalledTimes(1);
    const drops = prisma.operational_signal_drops.create.mock.calls.map(
      (c) => c[0].data,
    );
    expect(drops).toHaveLength(mutations.length);
    expect(JSON.stringify(drops)).not.toContain('a@b.co');

    // an invalid retention admits no event
    prisma.signal_inventories.findFirst.mockResolvedValue({
      id: 'inv-row',
      outcome_values: approved.outcome_values,
      fields: approved.fields,
      labels: approved.labels,
      retention_days: 0,
    });
    await expect(
      emitter.emit('login', 'login_outcome', {
        outcome: 'succeeded',
        artifact_sha: SHA,
      }),
    ).resolves.toEqual({ accepted: false, reason: 'RETENTION_INVALID' });
    expect(prisma.operational_signal_events.create).toHaveBeenCalledTimes(1);

    // an unapproved inventory (analytics cannot borrow it): the lookup is
    // pinned to OPERATIONS + APPROVED
    prisma.signal_inventories.findFirst.mockResolvedValue(null);
    await expect(
      emitter.emit('login', 'login_outcome', {
        outcome: 'succeeded',
        artifact_sha: SHA,
      }),
    ).resolves.toEqual({ accepted: false, reason: 'INVENTORY_UNAPPROVED' });
    expect(
      prisma.signal_inventories.findFirst.mock.calls.at(-1)?.[0].where,
    ).toEqual({
      inventory_type: 'OPERATIONS',
      journey: 'login',
      signal_name: 'login_outcome',
      status: 'APPROVED',
    });

    // 3. Read: unit, owner and runbook, separate outcomes, missing-signal
    // alerting, and only unexpired events count.
    const now = new Date('2026-11-10T12:00:00Z');
    const read = cohortProfilesPrismaDouble();
    read.signal_inventories.findMany.mockResolvedValue([
      {
        signal_name: 'login_outcome',
        unit: 'milliseconds',
        missing_signal_after_seconds: 900,
        alert_owner: 'on-call-operator',
        runbook_ref: 'runbooks/login.md',
      },
    ]);
    read.operational_signal_events.findFirst.mockResolvedValue({
      observed_at: new Date('2026-11-10T11:00:00Z'),
    });
    read.operational_signal_events.groupBy.mockResolvedValue([
      { outcome: 'failed', _count: { _all: 2 } },
      { outcome: 'requested', _count: { _all: 9 } },
    ]);
    const view = await new OpsSignalsService(read as never).readJourney(
      'login',
      now,
    );
    expect(view.signals[0]).toEqual({
      signal_name: 'login_outcome',
      unit: 'milliseconds',
      alert_owner: 'on-call-operator',
      runbook_ref: 'runbooks/login.md',
      state: 'MISSING',
      alerting: true,
      last_seen: '2026-11-10T11:00:00.000Z',
      state_age_seconds: 3600,
      outcomes: [
        { outcome: 'failed', count: 2 },
        { outcome: 'requested', count: 9 },
      ],
    });
    expect(
      read.operational_signal_events.findFirst.mock.calls[0][0].where,
    ).toMatchObject({ expires_at: { gt: now } });
    expect(
      read.operational_signal_events.groupBy.mock.calls[0][0].where,
    ).toMatchObject({ expires_at: { gt: now } });

    // a signal never seen is alerting, never healthy
    read.operational_signal_events.findFirst.mockResolvedValue(null);
    const unseen = await new OpsSignalsService(read as never).readJourney(
      'login',
      now,
    );
    expect(unseen.signals[0]).toMatchObject({
      state: 'UNKNOWN',
      alerting: true,
    });
  });
});
