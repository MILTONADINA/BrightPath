import { Prisma } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ErrorCode } from '../common/errors/error-codes';
import type { CohortProfileCapability } from '../common/capabilities/cohort-profiles.capabilities';
import { CohortProfilesAccessService } from './cohort-profiles-access.service';
import { steppedUp } from './testing/operator-write.spec-helper';
import { requestDigest } from './cohort-profiles-schema';
import { ProfileBudgetsService } from './profile-budgets.service';
import { ProfileEvidenceController } from './profile-evidence.controller';
import { ProfileLocaleAdmissionService } from './profile-locale-admission.service';
import {
  BUDGET_METRICS,
  CohortProfilesRecordBudgetDto,
} from './dto/cohort-profiles-evidence.dto';
import { cohortProfilesPrismaDouble } from './testing/cohort-profiles-prisma.fixture';

/**
 * US-08.2 Ground every performance claim in named physical devices and adverse
 * networks (feature 08; BP-BLUEPRINT-0023-001, BP-BLUEPRINT-0023-AC-001).
 *
 * Independent test: a budget claim missing the percentile or the device is
 * rejected; one measured on the named low-end phone under the constrained
 * profile is accepted as versioned evidence. Driven end to end through
 * ProfileEvidenceController -> CohortProfilesAccessService ->
 * ProfileBudgetsService over the Prisma double.
 */
const PLATFORM = '33333333-3333-4333-8333-333333333333';
const OTHER = '44444444-4444-4444-8444-444444444444';
const req = (sub: string) => ({ user: { sub } });

/** Named entry-level phone (<= 3 GB RAM) under a Slow-4G-or-worse profile. */
const lowEndMeasurement = (
  over: Partial<CohortProfilesRecordBudgetDto> = {},
): CohortProfilesRecordBudgetDto => ({
  intent_id: 'budget-startup-1',
  profile_key: 'first-school-portal-v1',
  metric: 'startup',
  device: {
    model: 'Entry Android A03 Core SM-A032F',
    os: 'Android 13 (Go edition)',
    ram_mb: 2048,
    storage_gb: 32,
    browser: 'Chrome 130.0.6723',
  },
  network: { name: 'slow-4g-constrained', downlink_kbps: 400, rtt_ms: 400 },
  power_condition: 'battery 40%, power saver on',
  storage_condition: '90% full',
  percentile: 75,
  sample_size: 40,
  window_start: '2026-11-07T00:00:00Z',
  window_end: '2026-11-08T00:00:00Z',
  value: '3120.25',
  unit: 'milliseconds',
  owner: 'engineering-lead',
  evidence_ref: 'lb-24/startup-run-1',
  ...over,
});

function harness(
  granted: [string, CohortProfileCapability][] = [
    [PLATFORM, 'profile.budget.record'],
  ],
) {
  const prisma = cohortProfilesPrismaDouble();
  prisma.performance_budgets.create.mockImplementation(
    (args: { data: Record<string, unknown> }) =>
      Promise.resolve({
        id: '55555555-5555-4555-8555-555555555555',
        profile_key: args.data.profile_key,
        metric: args.data.metric,
        value: args.data.value,
        unit: args.data.unit,
        percentile: args.data.percentile,
        sample_size: args.data.sample_size,
        request_digest: args.data.request_digest,
        created_at: new Date('2026-11-12T00:00:00Z'),
      }),
  );
  const access = new CohortProfilesAccessService(
    {
      platformGranted: (a: string, c: CohortProfileCapability) =>
        Promise.resolve(granted.some(([x, y]) => x === a && y === c)),
      tenantGranted: () => Promise.resolve(false),
    },
    steppedUp,
  );
  const controller = new ProfileEvidenceController(
    access,
    new ProfileBudgetsService(prisma as never),
    new ProfileLocaleAdmissionService(prisma as never),
  );
  return { prisma, controller };
}

async function refusal(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (error) {
    return error as { code: string; details?: { missing?: string[] } };
  }
  throw new Error('expected a refusal');
}

describe('US-08.2 performance claims: budgets require device, percentile, sample window and conditions', () => {
  it('rejects a claim missing the percentile, naming it, before any write', async () => {
    const { controller, prisma } = harness();
    const dto = lowEndMeasurement();
    delete dto.percentile;
    const err = await refusal(controller.recordBudget(req(PLATFORM), dto));
    expect(err.code).toBe(ErrorCode.PROFILE_BUDGET_METHODOLOGY_MISSING);
    expect(err.details?.missing).toEqual(['percentile']);
    expect(prisma.performance_budgets.create).not.toHaveBeenCalled();
    expect(prisma.control_plane_audit_facts.create).not.toHaveBeenCalled();
  });

  it('rejects a claim missing the device, naming every device field', async () => {
    const { controller, prisma } = harness();
    const dto = lowEndMeasurement();
    delete dto.device;
    const err = await refusal(controller.recordBudget(req(PLATFORM), dto));
    expect(err.code).toBe(ErrorCode.PROFILE_BUDGET_METHODOLOGY_MISSING);
    expect(err.details?.missing).toEqual([
      'device.model',
      'device.os',
      'device.ram_mb',
      'device.storage_gb',
      'device.browser',
    ]);
    expect(prisma.performance_budgets.create).not.toHaveBeenCalled();
  });

  it('rejects a universal number: no device, network, conditions, sample or window', async () => {
    const { controller } = harness();
    const err = await refusal(
      controller.recordBudget(req(PLATFORM), {
        intent_id: 'universal-2s',
        profile_key: 'first-school-portal-v1',
        metric: 'interaction',
        value: '2000',
        unit: 'milliseconds',
        owner: 'marketing',
        evidence_ref: 'slide-deck',
      }),
    );
    expect(err.code).toBe(ErrorCode.PROFILE_BUDGET_METHODOLOGY_MISSING);
    expect(err.details?.missing).toEqual(
      expect.arrayContaining([
        'device.model',
        'network.name',
        'power_condition',
        'storage_condition',
        'percentile',
        'sample_size',
        'window_start',
        'window_end',
      ]),
    );
  });

  it('rejects a bare "3G" label and a non-closed sample window', async () => {
    const { controller } = harness();
    const err = await refusal(
      controller.recordBudget(
        req(PLATFORM),
        lowEndMeasurement({
          network: { name: '3G' },
          window_start: '2026-11-08T00:00:00Z',
          window_end: '2026-11-07T00:00:00Z',
        }),
      ),
    );
    expect(err.details?.missing).toEqual([
      'network.downlink_kbps',
      'network.rtt_ms',
      'window',
    ]);
  });

  it('accepts the low-end phone measurement under the constrained profile as versioned evidence, audited in one transaction', async () => {
    const { controller, prisma } = harness();
    const dto = lowEndMeasurement();
    const row = await controller.recordBudget(req(PLATFORM), dto);
    expect(row).toMatchObject({
      metric: 'startup',
      percentile: 75,
      sample_size: 40,
      request_digest: requestDigest('profile.budget.record', { ...dto }),
    });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    const data = prisma.performance_budgets.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      device_model: 'Entry Android A03 Core SM-A032F',
      device_ram_mb: 2048,
      network_profile: 'slow-4g-constrained',
      network_downlink_kbps: 400,
      network_rtt_ms: 400,
      power_condition: 'battery 40%, power saver on',
      storage_condition: '90% full',
      recorded_by: PLATFORM,
    });
    expect(data.value).toBeInstanceOf(Prisma.Decimal);
    expect(data.value.toString()).toBe('3120.25');
    expect(data.window_start).toEqual(new Date('2026-11-07T00:00:00Z'));
    const audit = prisma.control_plane_audit_facts.create.mock.calls[0][0];
    expect(audit.data).toMatchObject({
      action: 'profile.budget.recorded',
      outcome_code: 'RECORDED',
      details: { metric: 'startup' },
    });
  });

  it('replays the committed budget for the same intent and refuses a changed body', async () => {
    const { controller, prisma } = harness();
    const dto = lowEndMeasurement();
    const digest = requestDigest('profile.budget.record', { ...dto });
    prisma.performance_budgets.findUnique.mockResolvedValue({
      id: 'b1',
      request_digest: digest,
    });
    await expect(
      controller.recordBudget(req(PLATFORM), dto),
    ).resolves.toMatchObject({ id: 'b1' });
    expect(prisma.performance_budgets.create).not.toHaveBeenCalled();
    await expect(
      controller.recordBudget(req(PLATFORM), { ...dto, value: '1.0' }),
    ).rejects.toMatchObject({ code: ErrorCode.PROFILE_INTENT_CONFLICT });
  });

  it('refuses without the platform capability before any read', async () => {
    const { controller, prisma } = harness([[OTHER, 'profile.budget.record']]);
    await expect(
      controller.recordBudget(req(PLATFORM), lowEndMeasurement()),
    ).rejects.toMatchObject({ code: ErrorCode.PROFILE_CAPABILITY_NOT_GRANTED });
    expect(prisma.performance_budgets.findUnique).not.toHaveBeenCalled();
  });

  it('covers every named measurement class and validates exact decimal values at the transport', async () => {
    expect([...BUDGET_METRICS]).toEqual([
      'startup',
      'interaction',
      'api',
      'payload',
      'memory',
      'battery',
      'storage',
      'sync',
    ]);
    const float = plainToInstance(
      CohortProfilesRecordBudgetDto,
      lowEndMeasurement({ value: '1e3' }),
    );
    expect((await validate(float)).map((e) => e.property)).toContain('value');
    const ok = plainToInstance(
      CohortProfilesRecordBudgetDto,
      lowEndMeasurement(),
    );
    expect(await validate(ok)).toEqual([]);
  });
});
