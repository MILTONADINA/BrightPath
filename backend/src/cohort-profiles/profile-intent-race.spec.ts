import { Prisma } from '@prisma/client';
import { requestDigest } from './cohort-profiles-schema';
import { ProfileBudgetsService } from './profile-budgets.service';
import { ProfileLocaleAdmissionService } from './profile-locale-admission.service';

const unique = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'x',
  });

const budget = {
  intent_id: 'b-1',
  profile_key: 'p',
  metric: 'startup',
  device: { model: 'm', os: 'o', ram_mb: 2048, storage_gb: 32, browser: 'c' },
  network: { name: 'n', downlink_kbps: 400, rtt_ms: 400 },
  power_condition: 'pc',
  storage_condition: 'sc',
  percentile: 75,
  sample_size: 40,
  window_start: '2026-11-07T00:00:00Z',
  window_end: '2026-11-08T00:00:00Z',
  value: '3120.25',
  unit: 'ms',
  owner: 'o',
  evidence_ref: 'e',
} as never;

function budgetSetup() {
  const tx = {
    performance_budgets: { create: jest.fn() },
    control_plane_audit: { create: jest.fn() },
  };
  const prisma: any = {
    performance_budgets: { findUnique: jest.fn() },
    $transaction: jest.fn((fn: (t: unknown) => unknown) => fn(tx)),
  };
  return { prisma, tx, svc: new ProfileBudgetsService(prisma) };
}

describe('ProfileBudgetsService intent races', () => {
  const digest = requestDigest('profile.budget.record', {
    ...(budget as object),
  });

  it('returns the committed row when the same intent won the race', async () => {
    const { prisma, tx, svc } = budgetSetup();
    tx.performance_budgets.create.mockRejectedValue(unique());
    prisma.performance_budgets.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'w1', request_digest: digest });
    await expect(svc.recordBudget('actor', budget)).resolves.toMatchObject({
      id: 'w1',
    });
    expect(
      prisma.performance_budgets.findUnique.mock.calls[1][0].where,
    ).toEqual({ intent_id: 'b-1' });
  });

  it('refuses when the intent was won by a different request', async () => {
    const { prisma, tx, svc } = budgetSetup();
    tx.performance_budgets.create.mockRejectedValue(unique());
    prisma.performance_budgets.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'w1', request_digest: 'other' });
    await expect(svc.recordBudget('actor', budget)).rejects.toMatchObject({
      code: expect.stringContaining('INTENT'),
    });
  });

  it('rethrows the unique violation when no winner can be found, and other errors unchanged', async () => {
    const { prisma, tx, svc } = budgetSetup();
    const err = unique();
    tx.performance_budgets.create.mockRejectedValue(err);
    prisma.performance_budgets.findUnique.mockResolvedValue(null);
    await expect(svc.recordBudget('actor', budget)).rejects.toBe(err);
    const boom = new Error('boom');
    tx.performance_budgets.create.mockRejectedValue(boom);
    await expect(svc.recordBudget('actor', budget)).rejects.toBe(boom);
  });

  it('replays an identical committed intent without writing', async () => {
    const { prisma, svc } = budgetSetup();
    prisma.performance_budgets.findUnique.mockResolvedValue({
      id: 'w1',
      request_digest: digest,
    });
    await expect(svc.recordBudget('actor', budget)).resolves.toMatchObject({
      id: 'w1',
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});

const journey = (name: string) => ({
  journey: name,
  evidence_ref: `a11y/${name}`,
  checks: {
    rtl: 'PASS',
    script_glyph: 'PASS',
    long_name: 'PASS',
    text_scale: 'PASS',
    keyboard: 'PASS',
    switch_access: 'PASS',
    screen_reader: 'PASS',
  },
});
const localeDto = {
  intent_id: 'l-1',
  surface: 'web',
  script: 'Latn',
  direction: 'ltr',
  translation_key_version: 'tk-1',
  untranslated_critical_keys: [],
  journeys: [journey('login'), journey('recovery')],
  review_kind: 'professional',
  review_ref: 'rev',
  a11y_ref: 'a11y',
  wcag_level: 'WCAG_2_2_AA',
} as never;

function localeSetup() {
  const tx = {
    locale_admissions: { create: jest.fn() },
    control_plane_audit: { create: jest.fn() },
  };
  const prisma: any = {
    locale_admissions: { findUnique: jest.fn() },
    $transaction: jest.fn((fn: (t: unknown) => unknown) => fn(tx)),
  };
  return { prisma, tx, svc: new ProfileLocaleAdmissionService(prisma) };
}

describe('ProfileLocaleAdmissionService intent handling', () => {
  const digest = requestDigest('profile.locale.admit', {
    ...(localeDto as object),
    locale: 'en',
  });

  it('replays an identical committed admission before evaluating anything', async () => {
    const { prisma, svc } = localeSetup();
    prisma.locale_admissions.findUnique.mockResolvedValue({
      id: 'a1',
      request_digest: digest,
    });
    await expect(
      svc.admitLocale('actor', 'en', localeDto),
    ).resolves.toMatchObject({ id: 'a1' });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('a different locale under the same intent is a conflict, never a replay', async () => {
    const { prisma, svc } = localeSetup();
    prisma.locale_admissions.findUnique.mockResolvedValue({
      id: 'a1',
      request_digest: digest,
    });
    await expect(
      svc.admitLocale('actor', 'sw', localeDto),
    ).rejects.toMatchObject({ code: expect.stringContaining('INTENT') });
  });

  it('returns the winner on a unique race with the same digest, refuses a different one, rethrows if none', async () => {
    const { prisma, tx, svc } = localeSetup();
    tx.locale_admissions.create.mockRejectedValue(unique());
    prisma.locale_admissions.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'w', request_digest: digest });
    await expect(
      svc.admitLocale('actor', 'en', localeDto),
    ).resolves.toMatchObject({ id: 'w' });
    prisma.locale_admissions.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'w', request_digest: 'other' });
    await expect(
      svc.admitLocale('actor', 'en', localeDto),
    ).rejects.toMatchObject({ code: expect.stringContaining('INTENT') });
    prisma.locale_admissions.findUnique.mockResolvedValue(null);
    await expect(
      svc.admitLocale('actor', 'en', localeDto),
    ).rejects.toBeInstanceOf(Prisma.PrismaClientKnownRequestError);
    const boom = new Error('boom');
    tx.locale_admissions.create.mockRejectedValue(boom);
    await expect(svc.admitLocale('actor', 'en', localeDto)).rejects.toBe(boom);
  });
});
