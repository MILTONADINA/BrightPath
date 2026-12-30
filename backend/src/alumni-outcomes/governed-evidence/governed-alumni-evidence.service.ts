import { PrismaService } from '../../prisma/prisma.service';
import { serializableStep } from './evidence-history';
import type { AlumniOutcomesContext } from '../alumni-outcomes-scope.helper';
import {
  EvidenceFamily,
  EvidenceReceiptReader,
  EvidenceReleaseAdmission,
  NamedEvidenceApprover,
  NoEvidenceReleaseAdmission,
  NoNamedEvidenceApprover,
  UnavailableEvidenceReceipts,
  withHeldApprover,
} from './evidence-contract';
import { isNotInForce, unavailable } from './evidence-guard';
import { pendingEvidence } from './evidence-pending';
import {
  publishEvidence,
  publishedSubjects,
  readEvidence,
  submitEvidence,
} from './evidence-steps';

/**
 * Controlled server lifecycle (creator, then school-named reviewer), not a
 * generic CRUD or ready-flag endpoint. Pattern:
 * institution-rules-certification.service.ts:79-112 (version binding) and
 * alumni-metrics.service.ts:65-90 (transaction + canonical audit writer).
 * Registered with refusing release, receipt and grant bindings; an activation
 * replaces all three, never only the release.
 */
export class GovernedAlumniEvidenceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reader: EvidenceReceiptReader = new UnavailableEvidenceReceipts(),
    private readonly approvers: NamedEvidenceApprover = new NoNamedEvidenceApprover(),
    private readonly admission: EvidenceReleaseAdmission = new NoEvidenceReleaseAdmission(),
    private readonly clock: () => Date = () => new Date(),
  ) {}

  async submit(
    ctx: AlumniOutcomesContext,
    family: EvidenceFamily,
    receiptId: string,
  ) {
    await this.admit(ctx, family);
    return serializableStep(this.prisma, (tx) =>
      submitEvidence(tx, ctx, family, receiptId, this.bindings()),
    );
  }

  async publish(
    ctx: AlumniOutcomesContext,
    family: EvidenceFamily,
    submissionId: string,
  ) {
    await this.admit(ctx, family);
    return withHeldApprover(this.approvers, (approvers) =>
      serializableStep(this.prisma, (tx) =>
        publishEvidence(tx, ctx, family, submissionId, {
          ...this.bindings(),
          approvers,
        }),
      ),
    );
  }

  async readInForce(
    ctx: AlumniOutcomesContext,
    family: EvidenceFamily,
    subjectKey: string,
  ) {
    await this.admit(ctx, family);
    return readEvidence(this.prisma, ctx, family, subjectKey, this.clock());
  }

  /** readInForce for a reader: null when nothing is in force, else it throws. */
  async findInForce(
    ctx: AlumniOutcomesContext,
    family: EvidenceFamily,
    subjectKey: string,
  ) {
    try {
      return await this.readInForce(ctx, family, subjectKey);
    } catch (error) {
      if (isNotInForce(error)) return null;
      throw error;
    }
  }

  /** Every subject's version in force. A closed release refuses, even empty. */
  async listInForce(ctx: AlumniOutcomesContext, family: EvidenceFamily) {
    await this.admit(ctx, family);
    const subjects = await publishedSubjects(this.prisma, ctx, family);
    const versions = await Promise.all(
      subjects.map((key) => this.findInForce(ctx, family, key)),
    );
    return versions.flatMap((version) => version ?? []);
  }

  /** One keyset page of the versions in force, by subject key, at most 100. */
  async pageInForce(
    ctx: AlumniOutcomesContext,
    family: EvidenceFamily,
    { limit = 25, after }: { limit?: number; after?: string },
  ) {
    await this.admit(ctx, family);
    const subjects = await publishedSubjects(this.prisma, ctx, family);
    const rest = subjects.filter((key) => !after || key > after);
    const page = rest.slice(0, Math.min(limit, 100));
    const versions = await Promise.all(
      page.map(async (subjectKey) => {
        const version = await this.findInForce(ctx, family, subjectKey);
        return version && { subject_key: subjectKey, ...version };
      }),
    );
    return {
      data: versions.flatMap((version) => version ?? []),
      pagination: 'LIVE_KEYSET' as const,
      next_cursor: rest.length > page.length ? page[page.length - 1] : null,
    };
  }

  async pendingSubmissions(
    ctx: AlumniOutcomesContext,
    family: EvidenceFamily,
    query: { limit?: number; after?: string },
  ) {
    await this.admit(ctx, family);
    return pendingEvidence(this.prisma, ctx, family, query, this.clock());
  }

  private bindings() {
    return {
      reader: this.reader,
      approvers: this.approvers,
      now: this.clock(),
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
