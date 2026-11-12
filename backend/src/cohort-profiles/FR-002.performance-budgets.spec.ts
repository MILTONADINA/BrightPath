import { ErrorCode } from '../common/errors/error-codes';
import { missingBudgetMethodology } from './profile-budget.helper';
import { ProfileBudgetsService } from './profile-budgets.service';
import { requestDigest } from './cohort-profiles-schema';
import { cohortProfilesPrismaDouble } from './testing/cohort-profiles-prisma.fixture';
import type { CohortProfilesRecordBudgetDto } from './dto/cohort-profiles-evidence.dto';

/** Feature 08 FR-002 (BP-BLUEPRINT-0023-001, BP-BLUEPRINT-0023-AC-001). */
const complete = (): CohortProfilesRecordBudgetDto => ({
  intent_id: 'budget-1',
  profile_key: 'first-school-portal-v1',
  metric: 'startup',
  device: {
    model: 'Entry phone X1',
    os: 'Android 13',
    ram_mb: 3072,
    storage_gb: 32,
    browser: 'Chrome 130',
  },
  network: { name: 'slow-4g', downlink_kbps: 1600, rtt_ms: 150 },
  power_condition: 'battery 50%, saver off',
  storage_condition: '80% full',
  percentile: 75,
  sample_size: 30,
  window_start: '2026-11-01T00:00:00Z',
  window_end: '2026-11-02T00:00:00Z',
  value: '2450.5',
  unit: 'milliseconds',
  owner: 'engineering-lead',
  evidence_ref: 'lb-24/run-1',
});

describe('FR-002 performance budgets need full methodology', () => {
  it('accepts a complete measurement', () => {
    expect(missingBudgetMethodology(complete())).toEqual([]);
  });

  it('names every missing methodology field (device, percentile, window, bare network label)', () => {
    const dto = complete();
    delete dto.percentile;
    delete dto.sample_size;
    dto.device = { model: 'Entry phone X1' };
    dto.network = { name: '3G' };
    expect(missingBudgetMethodology(dto)).toEqual([
      'device.os',
      'device.ram_mb',
      'device.storage_gb',
      'device.browser',
      'network.downlink_kbps',
      'network.rtt_ms',
      'percentile',
      'sample_size',
    ]);
  });

  it('refuses an inverted window', () => {
    expect(
      missingBudgetMethodology({
        ...complete(),
        window_end: '2026-10-01T00:00:00Z',
      }),
    ).toContain('window');
  });

  it('answers 422 PROFILE.BUDGET.METHODOLOGY_MISSING and writes nothing', async () => {
    const prisma = cohortProfilesPrismaDouble();
    const dto = complete();
    delete dto.device;
    await expect(
      new ProfileBudgetsService(prisma as never).recordBudget('a', dto),
    ).rejects.toMatchObject({
      code: ErrorCode.PROFILE_BUDGET_METHODOLOGY_MISSING,
    });
    expect(prisma.performance_budgets.create).not.toHaveBeenCalled();
  });

  it('records with a Decimal value and its audit fact in one transaction', async () => {
    const prisma = cohortProfilesPrismaDouble();
    prisma.performance_budgets.create.mockResolvedValue({ id: 'b1' });
    await new ProfileBudgetsService(prisma as never).recordBudget(
      'actor',
      complete(),
    );
    const data = prisma.performance_budgets.create.mock.calls[0][0].data;
    expect(data.value.toString()).toBe('2450.5');
    expect(data.percentile).toBe(75);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.control_plane_audit_facts.create).toHaveBeenCalledTimes(1);
  });

  it('replays the same intent and refuses the same intent with a different body', async () => {
    const prisma = cohortProfilesPrismaDouble();
    const dto = complete();
    const digest = requestDigest('profile.budget.record', { ...dto });
    prisma.performance_budgets.findUnique.mockResolvedValue({
      id: 'b1',
      request_digest: digest,
    });
    const service = new ProfileBudgetsService(prisma as never);
    await expect(service.recordBudget('a', dto)).resolves.toMatchObject({
      id: 'b1',
    });
    await expect(
      service.recordBudget('a', { ...dto, value: '1' }),
    ).rejects.toMatchObject({
      code: ErrorCode.PROFILE_INTENT_CONFLICT,
    });
    expect(prisma.performance_budgets.create).not.toHaveBeenCalled();
  });
});
