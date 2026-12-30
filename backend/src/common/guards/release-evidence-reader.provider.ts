import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  UX_EVIDENCE_KINDS,
  UX_INSUFFICIENT_ARTIFACTS,
  type UxEvidenceRecord,
} from '../ux/ux-evidence-gate.helper';
import type {
  ReleaseEvidenceReader,
  ReleaseEvidenceSnapshot,
} from './release-evidence-admission.helper';

/**
 * Feature 40 FR-005 / FR-014, US-40.4 (BP-UX-DESIGN-RELEASE-GATES-001,
 * BP-UX-OUTCOME-OBSERVATION-001): the evidence source behind
 * ReleaseAdmissionGuard.
 *
 * The guard is synchronous, so `snapshot()` serves an in-memory copy that a
 * bounded Prisma read of the CONTROL_PLANE table `ux_evidence_records`
 * refreshes on module init and then on an interval. It is read-only, has no
 * tenant route and no controller (STRUCT-CLOSED-CLASS: release-tooling write
 * only).
 *
 * Fail closed: before the first successful read, after any failed read, or
 * once the copy is stale, `snapshot()` returns null and the gate denies.
 *
 * The claim it builds asserts nothing the table cannot prove: the table has
 * no environment column, rollback-rehearsal kind or outcome-signal kind, and
 * no per-facet evidence, so `evidenced_facets` is empty, the rehearsal digest
 * is null and outcome signals are unapproved. The required locale is English
 * only (O-40-3). Release acceptance therefore stays closed until the owner
 * extends the record (ux-evidence-gate.helper header).
 */
export const RELEASE_EVIDENCE_REFRESH_MS = 60_000;
/** A copy older than this is no evidence. */
export const RELEASE_EVIDENCE_MAX_AGE_MS = 3 * RELEASE_EVIDENCE_REFRESH_MS;
/** Bounded reads: journeys per refresh and records per journey. */
export const RELEASE_EVIDENCE_MAX_JOURNEYS = 100;
export const RELEASE_EVIDENCE_MAX_RECORDS_PER_JOURNEY = 100;
/** O-40-3: release 1 is English only. */
export const RELEASE_REQUIRED_LOCALES: readonly string[] = ['en'];

const KNOWN_KINDS: readonly string[] = [
  ...UX_EVIDENCE_KINDS,
  ...UX_INSUFFICIENT_ARTIFACTS,
];

interface EvidenceRow {
  journey_id: string;
  kind: string;
  artifact_digest: string;
  device: string | null;
  locale: string | null;
  result: string;
  recorded_at: Date;
}

interface LoadedEvidence {
  loadedAt: number;
  byJourney: ReadonlyMap<string, readonly UxEvidenceRecord[]>;
}

function toRecord(row: EvidenceRow): UxEvidenceRecord | null {
  if (!KNOWN_KINDS.includes(row.kind)) return null;
  if (row.result !== 'PASS' && row.result !== 'FAIL') return null;
  return {
    journey_id: row.journey_id,
    kind: row.kind as UxEvidenceRecord['kind'],
    artifact_digest: row.artifact_digest,
    device: row.device ?? null,
    locale: row.locale ?? null,
    result: row.result,
    recorded_at: row.recorded_at.toISOString(),
    // Not stored by the table: unknown, so it cannot match any environment.
    environment: null,
    condition: null,
    independent: false,
  };
}

@Injectable()
export class ReleaseEvidenceReaderProvider
  implements ReleaseEvidenceReader, OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(ReleaseEvidenceReaderProvider.name);
  private loaded: LoadedEvidence | null = null;
  private timer?: ReturnType<typeof setInterval>;

  constructor(private readonly prisma: PrismaService) {}

  private now(): number {
    return Date.now();
  }

  async onModuleInit(): Promise<void> {
    await this.refresh();
    this.timer = setInterval(() => {
      void this.refresh();
    }, RELEASE_EVIDENCE_REFRESH_MS);
    this.timer.unref?.();
  }

  onModuleDestroy(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = undefined;
    }
  }

  /** Re-reads the bounded evidence set; a failure clears the copy. */
  async refresh(): Promise<void> {
    try {
      const journeys = await this.prisma.ux_evidence_records.findMany({
        distinct: ['journey_id'],
        select: { journey_id: true },
        orderBy: { journey_id: 'asc' },
        take: RELEASE_EVIDENCE_MAX_JOURNEYS,
      });
      const byJourney = new Map<string, UxEvidenceRecord[]>();
      for (const { journey_id } of journeys) {
        const rows: EvidenceRow[] =
          await this.prisma.ux_evidence_records.findMany({
            where: { journey_id },
            orderBy: [{ recorded_at: 'desc' }, { id: 'desc' }],
            take: RELEASE_EVIDENCE_MAX_RECORDS_PER_JOURNEY,
            select: {
              journey_id: true,
              kind: true,
              artifact_digest: true,
              device: true,
              locale: true,
              result: true,
              recorded_at: true,
            },
          });
        const records = rows
          .map(toRecord)
          .filter((r): r is UxEvidenceRecord => r !== null);
        byJourney.set(journey_id, records);
      }
      this.loaded = { loadedAt: this.now(), byJourney };
    } catch {
      this.loaded = null;
      this.logger.warn('release_evidence_refresh_failed_total');
    }
  }

  snapshot(
    journeyId: string,
    environment: string,
  ): ReleaseEvidenceSnapshot | null {
    const loaded = this.loaded;
    if (!loaded || !journeyId) return null;
    if (this.now() - loaded.loadedAt > RELEASE_EVIDENCE_MAX_AGE_MS) return null;
    const records = loaded.byJourney.get(journeyId);
    if (!records) return null;
    return {
      claim: {
        journey_id: journeyId,
        environment,
        required_locales: RELEASE_REQUIRED_LOCALES,
        evidenced_facets: [],
        rollback_rehearsal_digest: null,
        outcome_signals_approved: false,
      },
      records,
    };
  }
}
