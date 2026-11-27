import { journeyReleaseVerdict } from './release-evidence-admission.helper';
import {
  RELEASE_EVIDENCE_MAX_AGE_MS,
  RELEASE_EVIDENCE_MAX_JOURNEYS,
  RELEASE_EVIDENCE_MAX_RECORDS_PER_JOURNEY,
  ReleaseEvidenceReaderProvider,
} from './release-evidence-reader.provider';

const DIGEST = 'a'.repeat(64);

function row(kind: string, extra: Record<string, unknown> = {}) {
  return {
    journey_id: 'journey-x',
    kind,
    artifact_digest: DIGEST,
    device: null,
    locale: 'en',
    result: 'PASS',
    recorded_at: new Date('2026-11-10T00:00:00Z'),
    ...extra,
  };
}

function makePrisma(rows: unknown[], fail = false) {
  const findMany = jest.fn(async (args: { distinct?: string[] }) => {
    if (fail) throw new Error('db down');
    if (args.distinct) return [{ journey_id: 'journey-x' }];
    return rows;
  });
  return { prisma: { ux_evidence_records: { findMany } } as any, findMany };
}

describe('FR-005 FR-014 US-40.4 release evidence reader (fail-closed snapshot of ux_evidence_records)', () => {
  afterEach(() => jest.restoreAllMocks());

  it('returns null before the first successful read', () => {
    const { prisma } = makePrisma([]);
    const reader = new ReleaseEvidenceReaderProvider(prisma);
    expect(reader.snapshot('journey-x', 'vercel:production')).toBeNull();
  });

  it('reads with bounded queries, newest first', async () => {
    const { prisma, findMany } = makePrisma([row('WIREFLOW_REVIEW')]);
    const reader = new ReleaseEvidenceReaderProvider(prisma);
    await reader.refresh();
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        distinct: ['journey_id'],
        take: RELEASE_EVIDENCE_MAX_JOURNEYS,
      }),
    );
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { journey_id: 'journey-x' },
        orderBy: [{ recorded_at: 'desc' }, { id: 'desc' }],
        take: RELEASE_EVIDENCE_MAX_RECORDS_PER_JOURNEY,
      }),
    );
  });

  it('a wireflow review authorizes implementation but never release acceptance (FR-005)', async () => {
    const { prisma } = makePrisma([row('WIREFLOW_REVIEW')]);
    const reader = new ReleaseEvidenceReaderProvider(prisma);
    await reader.refresh();
    const snap = reader.snapshot('journey-x', 'vercel:production');
    const verdict = journeyReleaseVerdict(
      'journey-x',
      snap,
      'vercel:production',
    );
    expect(verdict.implementation_authorized).toBe(true);
    expect(verdict.release_accepted).toBe(false);
    expect(verdict.missing).toEqual(
      expect.arrayContaining([
        'facet:locale',
        'facet:state',
        'facet:accessibility',
        'facet:recovery',
      ]),
    );
  });

  it('deployed synthetics without a stored environment cannot support a claim (FR-014)', async () => {
    const { prisma } = makePrisma([
      row('DEPLOYED_SYNTHETIC'),
      row('OBSERVATION_WINDOW'),
      row('USABILITY_SESSION'),
      row('COMPONENT_TEST'),
    ]);
    const reader = new ReleaseEvidenceReaderProvider(prisma);
    await reader.refresh();
    const snap = reader.snapshot('journey-x', 'vercel:production');
    expect(snap?.records.every((r) => r.environment === null)).toBe(true);
    const verdict = journeyReleaseVerdict(
      'journey-x',
      snap,
      'vercel:production',
    );
    expect(verdict.release_accepted).toBe(false);
    expect(verdict.missing).toEqual(
      expect.arrayContaining([
        'deployed_synthetic',
        'observation_window',
        'rollback_rehearsal',
        'outcome_signals',
      ]),
    );
  });

  it('drops rows of unknown kind or result', async () => {
    const { prisma } = makePrisma([
      row('SOMETHING_ELSE'),
      row('WIREFLOW_REVIEW', { result: 'MAYBE' }),
    ]);
    const reader = new ReleaseEvidenceReaderProvider(prisma);
    await reader.refresh();
    expect(reader.snapshot('journey-x', 'node:production')?.records).toEqual(
      [],
    );
  });

  it('returns null for an unknown journey', async () => {
    const { prisma } = makePrisma([row('WIREFLOW_REVIEW')]);
    const reader = new ReleaseEvidenceReaderProvider(prisma);
    await reader.refresh();
    expect(reader.snapshot('other-journey', 'node:production')).toBeNull();
    expect(reader.snapshot('', 'node:production')).toBeNull();
  });

  it('a failed refresh clears the copy so the gate fails closed', async () => {
    const ok = makePrisma([row('WIREFLOW_REVIEW')]);
    const reader = new ReleaseEvidenceReaderProvider(ok.prisma);
    await reader.refresh();
    expect(reader.snapshot('journey-x', 'node:production')).not.toBeNull();
    ok.findMany.mockRejectedValueOnce(new Error('db down'));
    await reader.refresh();
    expect(reader.snapshot('journey-x', 'node:production')).toBeNull();
  });

  it('a stale copy is no evidence', async () => {
    const { prisma } = makePrisma([row('WIREFLOW_REVIEW')]);
    const reader = new ReleaseEvidenceReaderProvider(prisma);
    const t0 = 1_800_000_000_000;
    jest.spyOn(Date, 'now').mockReturnValue(t0);
    await reader.refresh();
    jest
      .spyOn(Date, 'now')
      .mockReturnValue(t0 + RELEASE_EVIDENCE_MAX_AGE_MS + 1);
    expect(reader.snapshot('journey-x', 'node:production')).toBeNull();
  });

  it('onModuleInit loads once and onModuleDestroy clears the interval', async () => {
    jest.useFakeTimers();
    try {
      const { prisma, findMany } = makePrisma([]);
      const reader = new ReleaseEvidenceReaderProvider(prisma);
      await reader.onModuleInit();
      expect(findMany).toHaveBeenCalled();
      reader.onModuleDestroy();
      const calls = findMany.mock.calls.length;
      jest.advanceTimersByTime(10 * 60_000);
      expect(findMany.mock.calls.length).toBe(calls);
    } finally {
      jest.useRealTimers();
    }
  });
});
