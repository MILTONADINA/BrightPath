import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { LmsLifecycleApprovers } from '../lms-lifecycle-approvers';
import {
  accessScope,
  unavailable,
  LMS_ACCESS_ADMISSION,
  type AccessActor,
  type AccessAdmissionPort,
  type AccessFamily,
} from './access-governance';
import { requireAccessPolicy } from './access-policy.service';
import { guardianChain, type GuardianTarget } from './guardian-context';
import {
  historyLimit,
  historyPage,
  olderThan,
  type HistoryWindow,
} from '../lms-history-page';

type Chain = Pick<
  GuardianTarget,
  'materialId' | 'studentId' | 'guardianUserId' | 'purpose'
>;

interface PolicyRow {
  id: string;
  version_no: number;
  family: string;
  purposes: string[];
  projections: string[];
  accommodation_rules: string[];
  effective_from: Date;
  effective_until: Date;
}
interface DecisionRow {
  id: string;
  version_no: number;
  state: string;
  record_ref: string | null;
  effective_from: Date;
  effective_until: Date;
}

const policyView = (row: PolicyRow) => ({
  id: row.id,
  version: row.version_no,
  family: row.family,
  values: {
    purposes: row.purposes,
    projections: row.projections,
    accommodationRules: row.accommodation_rules,
  },
  effectiveFrom: row.effective_from,
  effectiveUntil: row.effective_until,
});
const guardianView = (row: DecisionRow) => ({
  id: row.id,
  version: row.version_no,
  state: row.state,
  effectiveFrom: row.effective_from,
  effectiveUntil: row.effective_until,
});
const accommodationView = (row: DecisionRow) => ({
  id: row.id,
  version: row.version_no,
  accommodationRef: row.record_ref,
});

/** Approver-only history readers; a release admits each read operation first. */
@Injectable()
export class LmsAccessReads {
  constructor(
    private readonly prisma: PrismaService,
    private readonly approvers: LmsLifecycleApprovers,
    @Inject(LMS_ACCESS_ADMISSION)
    private readonly admission: AccessAdmissionPort,
  ) {}

  private async allow(
    actor: AccessActor,
    family: AccessFamily,
    operation: string,
  ): Promise<void> {
    if (!(await this.admission.isAdmitted(actor, operation)))
      unavailable('LMS.ACCESS.OPERATION_NOT_AVAILABLE');
    await this.approvers.isNamedApprover(
      actor.organizationId,
      family,
      actor.userId,
    );
  }

  async currentPolicy(actor: AccessActor, family: AccessFamily) {
    await this.allow(actor, family, 'lms.access.policy.read');
    return policyView(
      await requireAccessPolicy(this.prisma, actor, family, new Date()),
    );
  }

  async policies(
    actor: AccessActor,
    family: AccessFamily,
    page: HistoryWindow,
  ) {
    await this.allow(actor, family, 'lms.access.policy.read');
    const limit = historyLimit(page);
    const rows = await this.prisma.lms_access_policy_versions.findMany({
      where: { ...accessScope(actor), family, version_no: olderThan(page) },
      orderBy: { version_no: 'desc' },
      take: limit + 1,
    });
    return historyPage(rows.map(policyView), limit);
  }

  async policy(actor: AccessActor, family: AccessFamily, version: number) {
    await this.allow(actor, family, 'lms.access.policy.read');
    const row = await this.prisma.lms_access_policy_versions.findFirst({
      where: { ...accessScope(actor), family, version_no: version },
    });
    if (!row) throw new NotFoundException();
    return policyView(row);
  }

  async accommodations(
    actor: AccessActor,
    studentId: string,
    page: HistoryWindow,
  ) {
    await this.allowAccommodation(actor);
    const limit = historyLimit(page);
    const rows = await this.prisma.lms_accommodation_decisions.findMany({
      where: {
        ...accessScope(actor),
        chain_id: studentId,
        version_no: olderThan(page),
      },
      orderBy: { version_no: 'desc' },
      take: limit + 1,
    });
    return historyPage(rows.map(accommodationView), limit);
  }

  async accommodation(actor: AccessActor, studentId: string, version: number) {
    await this.allowAccommodation(actor);
    const row = await this.prisma.lms_accommodation_decisions.findFirst({
      where: {
        ...accessScope(actor),
        chain_id: studentId,
        version_no: version,
      },
    });
    if (!row) throw new NotFoundException();
    return accommodationView(row);
  }

  async guardianDecisions(
    actor: AccessActor,
    chain: Chain,
    page: HistoryWindow,
  ) {
    await this.allowGuardian(actor);
    const limit = historyLimit(page);
    const rows = await this.prisma.lms_guardian_grant_decisions.findMany({
      where: {
        ...accessScope(actor),
        version_no: olderThan(page),
        chain_id: guardianChain(chain),
      },
      orderBy: { version_no: 'desc' },
      take: limit + 1,
    });
    return historyPage(rows.map(guardianView), limit);
  }

  async guardianDecision(actor: AccessActor, id: string) {
    await this.allowGuardian(actor);
    const row = await this.prisma.lms_guardian_grant_decisions.findFirst({
      where: { ...accessScope(actor), id },
    });
    if (!row) throw new NotFoundException();
    return guardianView(row);
  }

  private allowGuardian(actor: AccessActor) {
    return this.allow(
      actor,
      'lms_guardian_material',
      'lms.access.guardian.history.read',
    );
  }

  private allowAccommodation(actor: AccessActor) {
    return this.allow(
      actor,
      'lms_accommodation',
      'lms.access.accommodation.history.read',
    );
  }
}
