import { PrismaService } from '../prisma/prisma.service';
import { boundedLimit, leafWhere } from './alumni-outcomes-scope.helper';
import type { AlumniOutcomesContext } from './alumni-outcomes-scope.helper';
import type {
  EvidenceFamily,
  EvidenceReceiptReader,
  EvidenceReleaseAdmission,
} from './governed-evidence/evidence-contract';
import { unavailable } from './governed-evidence/evidence-guard';

/** More unexpired publications than this are not answered. */
const PUBLISHED_BOUND = 500;

export interface EvidenceQueuePage {
  limit?: number;
  after?: string;
}

/** The two pickers of the evidence lifecycle. The guard has already decided. */
export class AlumniEvidenceQueueService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reader: EvidenceReceiptReader,
    private readonly admission: EvidenceReleaseAdmission,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  /** Unexpired submissions with no publication, keyset by id. */
  async pending(
    ctx: AlumniOutcomesContext,
    family: EvidenceFamily,
    { limit, after }: EvidenceQueuePage,
  ) {
    await this.admit(ctx, family);
    const now = this.clock();
    // A publication expires with its submission, so the unexpired ones are all
    // that can hide an unexpired submission.
    const published = await this.prisma.alumni_evidence_publications.findMany({
      where: { ...leafWhere(ctx), family, expires_at: { gt: now } },
      select: { submission_id: true },
      orderBy: { id: 'asc' },
      take: PUBLISHED_BOUND + 1,
    });
    if (published.length > PUBLISHED_BOUND) {
      unavailable('ALUMNI.EVIDENCE.TOO_MANY_SUBJECTS');
    }
    const size = boundedLimit(limit);
    const rows = await this.prisma.alumni_evidence_submissions.findMany({
      where: {
        ...leafWhere(ctx),
        family,
        expires_at: { gt: now },
        id: {
          notIn: published.map((row) => row.submission_id),
          ...(after && { gt: after }),
        },
      },
      select: {
        id: true,
        subject_key: true,
        policy_version_ref: true,
        reason: true,
        submitted_by: true,
        snapshot_at: true,
        expires_at: true,
      },
      orderBy: { id: 'asc' },
      take: size + 1,
    });
    const page = rows.slice(0, size);
    return {
      pagination: 'LIVE_KEYSET' as const,
      // Named one by one: drafted values and the digest never leave.
      data: page.map((row) => ({
        submission_id: row.id,
        subject_key: row.subject_key,
        policy_version_ref: row.policy_version_ref,
        reason: row.reason,
        submitted_by: row.submitted_by,
        snapshot_at: row.snapshot_at,
        expires_at: row.expires_at,
      })),
      next_cursor: rows.length > size ? page[page.length - 1].id : null,
    };
  }

  /** The receipts the authenticated reader can list, marked when submitted. */
  async receipts(
    ctx: AlumniOutcomesContext,
    family: EvidenceFamily,
    { limit, after }: EvidenceQueuePage,
  ) {
    await this.admit(ctx, family);
    if (!this.reader.listVerified) {
      unavailable('ALUMNI.EVIDENCE.RECEIPTS_UNAVAILABLE');
    }
    const size = boundedLimit(limit);
    const rows = await this.reader.listVerified(this.prisma, ctx, family, {
      after,
      take: size + 1,
    });
    const page = rows.slice(0, size);
    const submitted = await this.prisma.alumni_evidence_submissions.findMany({
      where: {
        ...leafWhere(ctx),
        family,
        id: { in: page.map((row) => row.id) },
      },
      select: { id: true },
      take: page.length,
    });
    const known = new Set(submitted.map((row) => row.id));
    return {
      pagination: 'LIVE_KEYSET' as const,
      data: page.map((row) => ({
        receipt_id: row.id,
        snapshot_at: row.snapshotAt,
        expires_at: row.expiresAt,
        policy_version_ref: row.policyVersionRef,
        reason: row.reason,
        submitted: known.has(row.id),
      })),
      next_cursor: rows.length > size ? page[page.length - 1].id : null,
    };
  }

  private async admit(
    ctx: AlumniOutcomesContext,
    family: EvidenceFamily,
  ): Promise<void> {
    if (!(await this.admission.isAdmitted(ctx, family))) {
      unavailable('ALUMNI.EVIDENCE.RELEASE_DISABLED');
    }
  }
}
