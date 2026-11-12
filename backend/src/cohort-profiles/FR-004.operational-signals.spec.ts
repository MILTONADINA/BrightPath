import { ErrorCode } from '../common/errors/error-codes';
import { validateSignalInventory } from './ops-signal-inventory.helper';
import { OpsSignalEmitterService } from './ops-signal-emitter.service';
import { signalState } from './ops-signal-state.helper';
import { OpsSignalsService } from './ops-signals.service';
import { cohortProfilesPrismaDouble } from './testing/cohort-profiles-prisma.fixture';
import type { CohortProfilesApproveSignalInventoryDto } from './dto/cohort-profiles-signals.dto';

/** Feature 08 FR-004 (BP-OPS-SIGNAL-001, BP-OPS-SIGNAL-AC-001, BP-BLUEPRINT-0433/0492). */
const inventory = (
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

describe('FR-004 operational signal inventory and missing-signal detection', () => {
  it('approves a bounded, redacted inventory', () => {
    expect(validateSignalInventory(inventory())).toBeNull();
  });

  it.each([
    [
      { fields: [{ name: 'user_email', transform: 'OPAQUE_ID' as const }] },
      'FIELD_UNAPPROVED',
    ],
    [
      {
        fields: [
          {
            name: 'client_ip',
            transform: 'CATEGORY' as const,
            allowed_values: ['a'],
          },
        ],
      },
      'FIELD_UNAPPROVED',
    ],
    [
      {
        fields: [
          {
            name: 'exception_text',
            transform: 'CATEGORY' as const,
            allowed_values: ['a'],
          },
        ],
      },
      'FIELD_UNAPPROVED',
    ],
    [
      { fields: [{ name: 'reason', transform: 'CATEGORY' as const }] },
      'CARDINALITY_UNBOUNDED',
    ],
    [
      { labels: [{ name: 'tenant_id', allowed_values: ['x'] }] },
      'CARDINALITY_UNBOUNDED',
    ],
    [
      {
        labels: [
          {
            name: 'route',
            allowed_values: Array.from({ length: 21 }, (_, i) => `r${i}`),
          },
        ],
      },
      'CARDINALITY_UNBOUNDED',
    ],
  ])('refuses %j with %s', (over, code) => {
    expect(validateSignalInventory(inventory(over))?.code).toBe(code);
  });

  it('never reports health by absence', () => {
    const now = new Date('2026-11-10T12:00:00Z');
    expect(signalState(null, 900, now)).toMatchObject({
      state: 'UNKNOWN',
      alerting: true,
    });
    expect(
      signalState(new Date('2026-11-10T11:00:00Z'), 900, now),
    ).toMatchObject({
      state: 'MISSING',
      alerting: true,
      state_age_seconds: 3600,
    });
    expect(
      signalState(new Date('2026-11-10T11:59:00Z'), 900, now),
    ).toMatchObject({
      state: 'OBSERVED',
      alerting: false,
    });
  });

  it('answers 404 for a journey with no approved OPERATIONS inventory', async () => {
    const prisma = cohortProfilesPrismaDouble();
    await expect(
      new OpsSignalsService(prisma as never).readJourney('login'),
    ).rejects.toMatchObject({
      code: ErrorCode.OPS_SIGNAL_JOURNEY_NOT_FOUND,
    });
    expect(
      prisma.signal_inventories.findMany.mock.calls[0][0].where,
    ).toMatchObject({
      inventory_type: 'OPERATIONS',
    });
  });

  it('shows request, acceptance and outcome separately and an unseen signal as alerting', async () => {
    const prisma = cohortProfilesPrismaDouble();
    prisma.signal_inventories.findMany.mockResolvedValue([
      {
        signal_name: 'login_outcome',
        unit: 'count',
        missing_signal_after_seconds: 900,
        alert_owner: 'o',
        runbook_ref: 'r',
      },
    ]);
    prisma.operational_signal_events.groupBy.mockResolvedValue([
      { outcome: 'accepted', _count: { _all: 3 } },
      { outcome: 'requested', _count: { _all: 5 } },
    ]);
    const view = await new OpsSignalsService(prisma as never).readJourney(
      'login',
    );
    expect(view.signals[0]).toMatchObject({
      state: 'UNKNOWN',
      alerting: true,
      outcomes: [
        { outcome: 'accepted', count: 3 },
        { outcome: 'requested', count: 5 },
      ],
    });
  });

  it('refuses an inventory with an unapproved field before any write', async () => {
    const prisma = cohortProfilesPrismaDouble();
    await expect(
      new OpsSignalsService(prisma as never).approveInventory(
        'a',
        inventory({ fields: [{ name: 'phone', transform: 'OPAQUE_ID' }] }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.OPS_SIGNAL_FIELD_UNAPPROVED });
    expect(prisma.signal_inventories.create).not.toHaveBeenCalled();
  });

  it('emits only against an approved OPERATIONS inventory; analytics cannot borrow it', async () => {
    const prisma = cohortProfilesPrismaDouble();
    const emitter = new OpsSignalEmitterService(prisma as never);
    const out = await emitter.emit('login', 'login_outcome', {
      outcome: 'succeeded',
      artifact_sha: 'abc1234',
    });
    expect(out).toEqual({ accepted: false, reason: 'INVENTORY_UNAPPROVED' });
    expect(
      prisma.signal_inventories.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      inventory_type: 'OPERATIONS',
      status: 'APPROVED',
    });
    expect(prisma.operational_signal_drops.create).toHaveBeenCalledWith({
      data: {
        journey: 'login',
        signal_name: 'login_outcome',
        reason: 'INVENTORY_UNAPPROVED',
      },
      select: { id: true },
    });
  });
});
