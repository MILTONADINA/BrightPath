import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ErrorCode } from '../common/errors/error-codes';
import type { CohortProfileCapability } from '../common/capabilities/cohort-profiles.capabilities';
import { CohortProfilesAccessService } from './cohort-profiles-access.service';
import {
  draftedByAnother,
  steppedUp,
} from './testing/operator-write.spec-helper';
import { OpsSignalEmitterService } from './ops-signal-emitter.service';
import { signalExpiresAt } from './ops-signal-retention.helper';
import { OpsSignalsController } from './ops-signals.controller';
import { OpsSignalsService } from './ops-signals.service';
import { CohortProfilesApproveSignalInventoryDto } from './dto/cohort-profiles-signals.dto';
import { cohortProfilesPrismaDouble } from './testing/cohort-profiles-prisma.fixture';

/**
 * US-08.4 Emit, retain and alert on one approved operational signal (feature
 * 08; BP-OPS-SIGNAL-001 and its acceptance rows BP-OPS-SIGNAL-AC-001,
 * BP-BLUEPRINT-0027-R02, 0099-R01, 0157-R01, 0159-R02, 0189-R01, 0245-R01,
 * 0280-R01, 0455-R03, 0463, 0492, 0433-FRESH028).
 *
 * Independent test: inject provider outage, delayed provisioning, audit failure
 * and seeded PII into a journey; bounded redacted signals fire to the named
 * owner, a missing signal alerts and no raw identifier survives. Driven end to
 * end through OpsSignalsController (approval, read), OpsSignalsService and the
 * OpsSignalEmitterService over an in-memory store behind the Prisma double.
 */
const PLATFORM = '33333333-3333-4333-8333-333333333333';
const SHA = 'abcdef1234567';
const DAY = 24 * 60 * 60 * 1000;
const req = { user: { sub: PLATFORM } };
const TENANT_UUID = '11111111-1111-4111-8111-111111111111';

type Row = Record<string, unknown>;

/** In-memory store honouring the predicates the feature-08 code sends. */
function store(
  granted: CohortProfileCapability[] = [
    'ops.signal_inventory.approve',
    'ops.signal.read',
  ],
) {
  const prisma = cohortProfilesPrismaDouble();
  const inventories: Row[] = [];
  const events: Row[] = [];
  const drops: Row[] = [];
  const matches = (row: Row, where: Row) =>
    Object.entries(where).every(([k, v]) => {
      if (v && typeof v === 'object' && !(v instanceof Date)) {
        const cond = v as { gte?: Date; gt?: Date };
        const at = row[k] as Date;
        if (cond.gte && !(at >= cond.gte)) return false;
        if (cond.gt && !(at > cond.gt)) return false;
        return true;
      }
      return row[k] === v;
    });
  prisma.signal_inventories.create.mockImplementation(
    ({ data }: { data: Row }) => {
      const row = {
        id: `inv-${inventories.length + 1}`,
        created_at: new Date(),
        ...data,
      };
      inventories.push(row);
      return Promise.resolve(row);
    },
  );
  prisma.signal_inventories.findFirst.mockImplementation(
    ({ where }: { where: Row }) =>
      Promise.resolve(inventories.find((r) => matches(r, where)) ?? null),
  );
  prisma.signal_inventories.findMany.mockImplementation(
    ({ where }: { where: Row }) =>
      Promise.resolve(inventories.filter((r) => matches(r, where))),
  );
  prisma.operational_signal_events.create.mockImplementation(
    ({ data }: { data: Row }) => {
      events.push({ ...data });
      return Promise.resolve({ id: `ev-${events.length}` });
    },
  );
  prisma.operational_signal_events.findFirst.mockImplementation(
    ({ where }: { where: Row }) => {
      const hits = events
        .filter((r) => matches(r, where))
        .sort((a, b) => +(b.observed_at as Date) - +(a.observed_at as Date));
      return Promise.resolve(hits[0] ?? null);
    },
  );
  prisma.operational_signal_events.groupBy.mockImplementation(
    ({ where }: { where: Row }) => {
      const counts = new Map<string, number>();
      for (const r of events.filter((e) => matches(e, where))) {
        counts.set(
          r.outcome as string,
          (counts.get(r.outcome as string) ?? 0) + 1,
        );
      }
      return Promise.resolve(
        [...counts.entries()]
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([outcome, n]) => ({ outcome, _count: { _all: n } })),
      );
    },
  );
  prisma.operational_signal_drops.create.mockImplementation(
    ({ data }: { data: Row }) => {
      drops.push({ ...data, dropped_at: new Date() });
      return Promise.resolve({ id: `drop-${drops.length}` });
    },
  );
  prisma.operational_signal_drops.groupBy.mockResolvedValue([]);
  const access = new CohortProfilesAccessService(
    {
      platformGranted: (a: string, c: CohortProfileCapability) =>
        Promise.resolve(a === PLATFORM && granted.includes(c)),
      tenantGranted: () => Promise.resolve(false),
    },
    steppedUp,
    draftedByAnother,
  );
  const service = new OpsSignalsService(prisma as never);
  const controller = new OpsSignalsController(access, service);
  const emitter = new OpsSignalEmitterService(prisma as never);
  return { prisma, controller, service, emitter, inventories, events, drops };
}

const inventory = (
  over: Partial<CohortProfilesApproveSignalInventoryDto> = {},
): CohortProfilesApproveSignalInventoryDto => ({
  intent_id: `inv-${over.journey ?? 'login'}-${over.signal_name ?? 'login_outcome'}`,
  inventory_type: 'OPERATIONS',
  journey: 'login',
  signal_name: 'login_outcome',
  unit: 'milliseconds',
  outcome_values: [
    'requested',
    'accepted',
    'succeeded',
    'failed',
    'indeterminate',
  ],
  fields: [
    { name: 'session_ref', transform: 'OPAQUE_ID' },
    {
      name: 'fault',
      transform: 'CATEGORY',
      allowed_values: [
        'none',
        'provider_outage',
        'queue_delay',
        'restore_corruption',
        'missing_scope',
        'delayed_provisioning',
        'held_quota',
        'exceptional_support',
      ],
    },
    { name: 'age_seconds', transform: 'NUMBER' },
  ],
  labels: [{ name: 'surface', allowed_values: ['web', 'native'] }],
  retention_class: 'ops-security-telemetry',
  retention_days: 30,
  alert_owner: 'on-call-operator',
  runbook_ref: 'runbooks/login-outcome.md',
  missing_signal_after_seconds: 900,
  ...over,
});

describe('US-08.4 operational signal: unit/outcome, redaction, bounded labels, missing-signal, owner/runbook, retention', () => {
  const sha = process.env.BRIGHTPATH_RELEASE_SHA;
  beforeEach(() => {
    process.env.BRIGHTPATH_RELEASE_SHA = SHA;
  });
  afterAll(() => {
    if (sha === undefined) delete process.env.BRIGHTPATH_RELEASE_SHA;
    else process.env.BRIGHTPATH_RELEASE_SHA = sha;
  });

  it('approves only the exact operational inventory and accepts a valid bounded latency/outcome signal (0433-FRESH028)', async () => {
    const s = store();
    await s.controller.approve(req, inventory());
    const out = await s.emitter.emit('login', 'login_outcome', {
      outcome: 'succeeded',
      value: 412,
      labels: { surface: 'web' },
      fields: {
        session_ref: '9F0B4E1A-0C2D-4E3F-8A9B-0123456789AB',
        fault: 'none',
      },
      artifact_sha: SHA,
    });
    expect(out).toEqual({ accepted: true });
    expect(s.events[0]).toMatchObject({
      journey: 'login',
      outcome: 'succeeded',
      labels: { surface: 'web' },
      fields: {
        session_ref: '9f0b4e1a-0c2d-4e3f-8a9b-0123456789ab',
        fault: 'none',
      },
      artifact_sha: SHA,
    });
    expect(
      s.prisma.control_plane_audit_facts.create.mock.calls[0][0].data,
    ).toMatchObject({
      action: 'ops.signal_inventory.approved',
      details: { inventory_type: 'OPERATIONS' },
    });
  });

  it('rejects unapproved fields, excessive label cardinality and a wrong artifact identity, counting only the reason', async () => {
    const s = store();
    await s.controller.approve(req, inventory());
    const base = { outcome: 'failed', artifact_sha: SHA };
    expect(
      await s.emitter.emit('login', 'login_outcome', {
        ...base,
        fields: { request_body: 'x' },
      }),
    ).toEqual({ accepted: false, reason: 'FIELD_UNAPPROVED' });
    expect(
      await s.emitter.emit('login', 'login_outcome', {
        ...base,
        labels: { surface: 'tablet-42' },
      }),
    ).toEqual({ accepted: false, reason: 'CARDINALITY_UNBOUNDED' });
    expect(
      await s.emitter.emit('login', 'login_outcome', {
        ...base,
        artifact_sha: 'fedcba7654321',
      }),
    ).toEqual({ accepted: false, reason: 'ARTIFACT_MISMATCH' });
    expect(s.events).toHaveLength(0);
    expect(s.drops.map((d) => d.reason)).toEqual([
      'FIELD_UNAPPROVED',
      'CARDINALITY_UNBOUNDED',
      'ARTIFACT_MISMATCH',
    ]);
    expect(Object.keys(s.drops[0]).sort()).toEqual([
      'dropped_at',
      'journey',
      'reason',
      'signal_name',
    ]);
  });

  it('refuses an inventory with an unbounded label or an identifier label before any write', async () => {
    const s = store();
    await expect(
      s.controller.approve(
        req,
        inventory({
          labels: [
            {
              name: 'school',
              allowed_values: Array.from({ length: 21 }, (_, i) => `s${i}`),
            },
          ],
        }),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.OPS_SIGNAL_CARDINALITY_UNBOUNDED,
    });
    await expect(
      s.controller.approve(
        req,
        inventory({
          labels: [{ name: 'tenant_id', allowed_values: ['a'] }],
        }),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.OPS_SIGNAL_CARDINALITY_UNBOUNDED,
    });
    expect(s.inventories).toHaveLength(0);
  });

  it('seeded raw email, phone, IP, user agent and token never survive login/recovery signals (0157-R01, FR-008)', async () => {
    const s = store();
    await s.controller.approve(
      req,
      inventory({ journey: 'recovery', signal_name: 'recovery_outcome' }),
    );
    for (const field of [
      'email',
      'phone',
      'ip',
      'user_agent',
      'token',
      'exception_text',
    ]) {
      await expect(
        s.controller.approve(
          req,
          inventory({
            intent_id: `bad-${field}`,
            signal_name: `bad_${field}`,
            fields: [{ name: field, transform: 'OPAQUE_ID' }],
          }),
        ),
      ).rejects.toMatchObject({ code: ErrorCode.OPS_SIGNAL_FIELD_UNAPPROVED });
    }
    const canaries = [
      'ada@example.com',
      '+254712345678',
      '203.0.113.7',
      'Mozilla/5.0 (Linux; Android 13)',
      'eyJhbGciOiJIUzI1NiJ9.e30.sig',
    ];
    for (const canary of canaries) {
      const out = await s.emitter.emit('recovery', 'recovery_outcome', {
        outcome: 'failed',
        artifact_sha: SHA,
        fields: { session_ref: canary, fault: canary },
        labels: { surface: 'web' },
      });
      expect(out.accepted).toBe(false);
    }
    const persisted = JSON.stringify([s.events, s.drops, s.inventories]);
    for (const canary of canaries) expect(persisted).not.toContain(canary);
  });

  it('expiry follows the selected data-class schedule, never a fixed two-year default (0157-R01)', async () => {
    const s = store();
    await s.controller.approve(req, inventory({ retention_days: 30 }));
    await s.controller.approve(
      req,
      inventory({
        signal_name: 'recovery_outcome',
        retention_class: 'ops-audit-support',
        retention_days: 400,
      }),
    );
    await s.emitter.emit('login', 'login_outcome', {
      outcome: 'succeeded',
      artifact_sha: SHA,
    });
    await s.emitter.emit('login', 'recovery_outcome', {
      outcome: 'succeeded',
      artifact_sha: SHA,
    });
    const span = (e: Row) =>
      (+(e.expires_at as Date) - +(e.observed_at as Date)) / DAY;
    expect(s.events.map(span)).toEqual([30, 400]);
    const twoYears = plainToInstance(
      CohortProfilesApproveSignalInventoryDto,
      inventory({ retention_days: 730 }),
    );
    expect((await validate(twoYears)).map((e) => e.property)).toContain(
      'retention_days',
    );
    expect(signalExpiresAt(new Date(), 730)).toBeNull();
    // An expired event is never read back as evidence.
    const now = new Date(+(s.events[0].expires_at as Date) + 1000);
    const view = await s.service.readJourney('login', now);
    expect(
      view.signals.find((x) => x.signal_name === 'login_outcome'),
    ).toMatchObject({ state: 'UNKNOWN', alerting: true });
  });

  it('a missing signal alerts and absence is never healthy; a fresh signal shows recovery (0492, 0159-R02, 0027-R02)', async () => {
    const s = store();
    await s.controller.approve(req, inventory());
    const unseen = await s.controller.read(req, { journey: 'login' });
    expect(unseen.signals[0]).toMatchObject({
      state: 'UNKNOWN',
      alerting: true,
      last_seen: null,
      alert_owner: 'on-call-operator',
      runbook_ref: 'runbooks/login-outcome.md',
    });
    await s.emitter.emit('login', 'login_outcome', {
      outcome: 'failed',
      fields: { fault: 'provider_outage' },
      artifact_sha: SHA,
    });
    const observedAt = s.events[0].observed_at as Date;
    const stale = await s.service.readJourney(
      'login',
      new Date(+observedAt + 901_000),
    );
    expect(stale.signals[0]).toMatchObject({
      state: 'MISSING',
      alerting: true,
    });
    const fresh = await s.service.readJourney(
      'login',
      new Date(+observedAt + 60_000),
    );
    expect(fresh.signals[0]).toMatchObject({
      state: 'OBSERVED',
      alerting: false,
      outcomes: [{ outcome: 'failed', count: 1 }],
    });
  });

  it('a telemetry store failure is reported as not accepted and the read stays alerting (0159-R02)', async () => {
    const s = store();
    await s.controller.approve(req, inventory());
    s.prisma.operational_signal_events.create.mockRejectedValueOnce(
      new Error('store down'),
    );
    expect(
      await s.emitter.emit('login', 'login_outcome', {
        outcome: 'succeeded',
        artifact_sha: SHA,
      }),
    ).toEqual({ accepted: false, reason: 'STORE_UNAVAILABLE' });
    expect(
      (await s.controller.read(req, { journey: 'login' })).signals[0],
    ).toMatchObject({ alerting: true });
  });

  it('a required audit failure blocks the inventory approval (0159-R02)', async () => {
    const s = store();
    s.prisma.control_plane_audit_facts.create.mockRejectedValueOnce(
      new Error('audit down'),
    );
    s.prisma.$transaction.mockImplementationOnce(
      async (fn: (tx: unknown) => unknown) => {
        const snapshot = s.inventories.length;
        try {
          return await fn(s.prisma);
        } catch (e) {
          s.inventories.length = snapshot;
          throw e;
        }
      },
    );
    await expect(s.controller.approve(req, inventory())).rejects.toThrow(
      'audit down',
    );
    expect(s.inventories).toHaveLength(0);
  });

  it('shows provider request and acceptance separately and alerts while the outcome is unresolved (0463, 0280-R01)', async () => {
    const s = store();
    await s.controller.approve(
      req,
      inventory({
        journey: 'fee_payment',
        signal_name: 'provider_request',
        alert_owner: 'payments-owner',
      }),
    );
    await s.controller.approve(
      req,
      inventory({
        journey: 'fee_payment',
        signal_name: 'provider_outcome',
        alert_owner: 'finance-reconciliation-owner',
        runbook_ref: 'runbooks/indeterminate-payment.md',
      }),
    );
    await s.controller.approve(
      req,
      inventory({
        journey: 'fee_payment',
        signal_name: 'callback_auth',
        alert_owner: 'security-owner',
        runbook_ref: 'runbooks/callback-auth.md',
      }),
    );
    await s.emitter.emit('fee_payment', 'provider_request', {
      outcome: 'requested',
      artifact_sha: SHA,
    });
    await s.emitter.emit('fee_payment', 'provider_request', {
      outcome: 'accepted',
      artifact_sha: SHA,
    });
    const view = await s.controller.read(req, { journey: 'fee_payment' });
    const by = (n: string) => view.signals.find((x) => x.signal_name === n)!;
    expect(by('provider_request').outcomes).toEqual([
      { outcome: 'accepted', count: 1 },
      { outcome: 'requested', count: 1 },
    ]);
    expect(by('provider_outcome')).toMatchObject({
      state: 'UNKNOWN',
      alerting: true,
      alert_owner: 'finance-reconciliation-owner',
    });
    expect(by('callback_auth')).toMatchObject({
      alerting: true,
      alert_owner: 'security-owner',
    });
    expect(by('provider_outcome').alert_owner).not.toBe(
      by('callback_auth').alert_owner,
    );
  });

  it('tenancy faults emit bounded category/age signals to the named owner without protected ids (0099-R01)', async () => {
    const s = store();
    await s.controller.approve(
      req,
      inventory({
        journey: 'provisioning',
        signal_name: 'tenancy_fault',
        alert_owner: 'tenancy-recovery-owner',
      }),
    );
    for (const fault of [
      'missing_scope',
      'delayed_provisioning',
      'held_quota',
      'exceptional_support',
    ]) {
      expect(
        await s.emitter.emit('provisioning', 'tenancy_fault', {
          outcome: 'failed',
          fields: { fault, age_seconds: 3600 },
          artifact_sha: SHA,
        }),
      ).toEqual({ accepted: true });
    }
    expect(
      await s.emitter.emit('provisioning', 'tenancy_fault', {
        outcome: 'failed',
        labels: { tenant: TENANT_UUID },
        artifact_sha: SHA,
      }),
    ).toEqual({ accepted: false, reason: 'FIELD_UNAPPROVED' });
    expect(JSON.stringify(s.events)).not.toContain(TENANT_UUID);
    const view = await s.controller.read(req, { journey: 'provisioning' });
    expect(view.signals[0]).toMatchObject({
      alert_owner: 'tenancy-recovery-owner',
      outcomes: [{ outcome: 'failed', count: 4 }],
    });
  });

  it('analytics, crash and replay stay independently disabled and cannot borrow the operations approval (0433-FRESH028, 0455-R03)', async () => {
    const s = store();
    await s.controller.approve(
      req,
      inventory({ inventory_type: 'ANALYTICS', intent_id: 'analytics-1' }),
    );
    expect(
      await s.emitter.emit('login', 'login_outcome', {
        outcome: 'succeeded',
        artifact_sha: SHA,
      }),
    ).toEqual({ accepted: false, reason: 'INVENTORY_UNAPPROVED' });
    await expect(
      s.controller.read(req, { journey: 'login' }),
    ).rejects.toMatchObject({ code: ErrorCode.OPS_SIGNAL_JOURNEY_NOT_FOUND });
    await s.controller.approve(req, inventory({ intent_id: 'ops-1' }));
    expect(
      await s.emitter.emit('login', 'login_outcome', {
        outcome: 'succeeded',
        artifact_sha: SHA,
      }),
    ).toEqual({ accepted: true });
    expect(s.events[0].inventory_id).toBe(
      s.inventories.find((i) => i.inventory_type === 'OPERATIONS')!.id,
    );
  });

  it('an inventory without a state-age threshold or recovery owner cannot be approved (0492)', async () => {
    const dto = plainToInstance(CohortProfilesApproveSignalInventoryDto, {
      ...inventory(),
      alert_owner: undefined,
      missing_signal_after_seconds: undefined,
    });
    expect((await validate(dto)).map((e) => e.property)).toEqual(
      expect.arrayContaining(['alert_owner', 'missing_signal_after_seconds']),
    );
  });

  it('refuses approval and reads without the platform capabilities', async () => {
    const s = store([]);
    await expect(s.controller.approve(req, inventory())).rejects.toMatchObject({
      code: ErrorCode.PROFILE_CAPABILITY_NOT_GRANTED,
    });
    await expect(
      s.controller.read(req, { journey: 'login' }),
    ).rejects.toMatchObject({ code: ErrorCode.PROFILE_CAPABILITY_NOT_GRANTED });
    expect(s.prisma.signal_inventories.findUnique).not.toHaveBeenCalled();
    expect(s.prisma.signal_inventories.findMany).not.toHaveBeenCalled();
  });

  // OPEN (unproven, tracked in workers/open-questions/backend-it-todo-2026-11-18.md): 0189-R01 academic decimal/rounding oracle, wrong-school, stale policy, self-approval and partial-render mutations: anchored by the academic feature that owns those boundaries
  // OPEN (unproven, tracked in workers/open-questions/backend-it-todo-2026-11-18.md): 0245-R01 HR/payroll protected-field, reviewer conflict, revocation, rounding, bank export and payslip scope mutations: anchored by the HR/payroll feature
  // OPEN (unproven, tracked in workers/open-questions/backend-it-todo-2026-11-18.md): 0280-R01 a sandbox or green UI cannot yield a live settlement readiness receipt: anchored by the payments feature
});
