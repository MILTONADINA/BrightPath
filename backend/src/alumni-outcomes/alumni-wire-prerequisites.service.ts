import { operationalSchoolExists } from '../common/operational-school-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import type { AlumniOutcomesContext } from './alumni-outcomes-scope.helper';
import {
  EvidenceReleaseAdmission,
  NamedEvidenceApprover,
  NoEvidenceReleaseAdmission,
  NoNamedEvidenceApprover,
  withHeldApprover,
} from './governed-evidence/evidence-contract';
import { unavailable } from './governed-evidence/evidence-guard';
import { serializableStep } from './governed-evidence/evidence-history';
import {
  draftWirePrerequisite,
  listWirePrerequisites,
  publishWirePrerequisite,
  WirePrerequisiteDraft,
} from './governed-evidence/wire-prerequisite-steps';

/**
 * FR-018: draft, publish and list wire prerequisites. The default approver and
 * release bindings refuse; nothing here enables settlement.
 */
export class AlumniWirePrerequisitesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly approvers: NamedEvidenceApprover = new NoNamedEvidenceApprover(),
    private readonly admission: EvidenceReleaseAdmission = new NoEvidenceReleaseAdmission(),
    private readonly clock: () => Date = () => new Date(),
  ) {}

  async draft(ctx: AlumniOutcomesContext, draft: WirePrerequisiteDraft) {
    await this.admit(ctx);
    await this.proveSchool(ctx);
    return serializableStep(this.prisma, (tx) =>
      draftWirePrerequisite(tx, ctx, draft, this.clock()),
    );
  }

  async publish(ctx: AlumniOutcomesContext, id: string) {
    await this.admit(ctx);
    await this.proveSchool(ctx);
    return withHeldApprover(this.approvers, (approvers) =>
      serializableStep(this.prisma, (tx) =>
        publishWirePrerequisite(tx, ctx, id, approvers, this.clock()),
      ),
    );
  }

  async list(
    ctx: AlumniOutcomesContext,
    query: { limit?: number; after?: string },
  ) {
    await this.admit(ctx);
    await this.proveSchool(ctx);
    return listWirePrerequisites(this.prisma, ctx, query, this.clock());
  }

  /**
   * FR-018 school proof: a tenant-wide role scope passes any organization id,
   * so every path proves, before its first read, that the id is an operational
   * school of the caller's tenant. The refusal is the missing-draft answer.
   * The approver check of publish asks a different question: who may approve.
   */
  private async proveSchool(ctx: AlumniOutcomesContext): Promise<void> {
    const school = await operationalSchoolExists(
      this.prisma,
      ctx.tenantId,
      ctx.organizationId,
    );
    if (!school) unavailable('ALUMNI.EVIDENCE.UNAVAILABLE');
  }

  private async admit(ctx: AlumniOutcomesContext): Promise<void> {
    if (!(await this.admission.isAdmitted(ctx, 'WIRE_PREREQUISITE'))) {
      unavailable('ALUMNI.EVIDENCE.RELEASE_DISABLED');
    }
  }
}
