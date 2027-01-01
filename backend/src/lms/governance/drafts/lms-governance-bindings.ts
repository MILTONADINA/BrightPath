import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { databaseNow } from '../../../approver-grants/approver-grants-clock.helper';
import {
  anyUsableNominee,
  nominations,
} from '../../../approver-grants/approver-grants-read.helper';
import { loadSessionElevation } from '../../../auth/mfa-session-proof.helper';
import { PrismaService } from '../../../prisma/prisma.service';
import { LMS_APPROVER_FAMILIES } from '../../lms-approver-families';
import {
  governanceOperation,
  type GovernanceAdmissionPort,
  type GovernanceApproval,
  type GovernanceFamily,
  type GovernanceSource,
  type GovernanceSourcePort,
} from '../lms-governance.contract';
import { unavailable } from '../lms-governance-validation.helper';
import { draftValues } from './lms-governance-draft-entries.helper';

/** The lane's own evidence identity: a version names the drafts that fed it. */
export const DRAFT_LANE = {
  version: 'lms-governance-drafts-v1',
  artifactRef: 'lms_governance_drafts',
} as const;

/** The families a school can publish. The capability profile is owned by the
 * signed release profile, so it stays unbound here and is never admitted. */
export const DRAFTABLE_FAMILIES = [
  'lms_external_resource_registry',
  'lms_transfer_limits',
] as const satisfies readonly GovernanceFamily[];

/**
 * A school is admitted to a family while a nominee of that family is usable:
 * the live nomination and the person's stored membership. A read that fails
 * admits nothing.
 */
@Injectable()
export class LmsNominationAdmission implements GovernanceAdmissionPort {
  constructor(private readonly prisma: PrismaService) {}

  async current(tenantId: string, schoolId: string) {
    try {
      const at = await databaseNow(this.prisma);
      if (!at) return null;
      const operationIds = new Set<string>();
      for (const family of DRAFTABLE_FAMILIES) {
        const rows = await nominations(this.prisma, {
          tenantId,
          organizationId: schoolId,
          family: LMS_APPROVER_FAMILIES[family],
          at,
        });
        const usable = await anyUsableNominee(
          this.prisma,
          tenantId,
          schoolId,
          rows.map((row) => row.principal_id),
          at,
        );
        if (!usable) continue;
        operationIds.add(governanceOperation(family, 'read'));
        operationIds.add(governanceOperation(family, 'publish'));
      }
      return operationIds.size ? { ...DRAFT_LANE, operationIds } : null;
    } catch {
      new Logger('LmsNominationAdmission').warn(
        'lms_governance_admission_unreadable',
      );
      return null;
    }
  }
}

/** The second factor of THIS session, read from the store and not the request. */
export async function requireSecondFactor(
  db: Parameters<typeof loadSessionElevation>[0],
  personId: string,
  sessionId: string | null | undefined,
): Promise<void> {
  if (await loadSessionElevation(db, personId, sessionId ?? null)) return;
  throw new ForbiddenException({
    code: 'SECURITY.STEP_UP.REQUIRED',
    message: 'Confirm your second factor to continue.',
  });
}

/** The retained source of a governed version: one stored draft of this school. */
@Injectable()
export class LmsDraftSource implements GovernanceSourcePort {
  constructor(private readonly prisma: PrismaService) {}

  async load(tenantId: string, schoolId: string, sourceRef: string) {
    const draft = await this.draft(this.prisma, tenantId, schoolId, sourceRef);
    if (!draft) return null;
    const source: GovernanceSource = {
      tenantId,
      schoolId,
      family: draft.family as GovernanceFamily,
      profileVersion: DRAFT_LANE.version,
      artifactRef: DRAFT_LANE.artifactRef,
      subjectId: draft.author_id,
      effectiveFrom: draft.created_at,
      effectiveTo: draft.effective_to,
      provenance: `lms_governance_drafts:${draft.id}`,
      state: draft.target_state as GovernanceSource['state'],
      values: await draftValues(this.prisma, draft),
    };
    return source;
  }

  /** A returned draft is no source of anything. */
  async isCurrent(tenantId: string, schoolId: string, sourceRef: string) {
    const draft = await this.draft(this.prisma, tenantId, schoolId, sourceRef);
    return draft !== null;
  }

  /** In the writing transaction, after the school lock. */
  async assertApprovable(
    tx: Prisma.TransactionClient,
    approval: GovernanceApproval,
  ): Promise<void> {
    const { tenantId, schoolId, family } = approval;
    await requireSecondFactor(tx, approval.personId, approval.sessionId);
    const draft = await this.draft(tx, tenantId, schoolId, approval.sourceRef);
    if (!draft || draft.family !== family)
      unavailable('GOVERNANCE_SOURCE_STALE');
    const scope = {
      tenant_id: tenantId,
      organization_id: schoolId,
      family,
    };
    const newest = await tx.lms_governance_drafts.findFirst({
      where: scope,
      orderBy: { draft_no: 'desc' },
      select: { id: true },
    });
    if (newest?.id !== draft.id || draft.base_version !== approval.baseVersion)
      unavailable('GOVERNANCE_BASE_VERSION_STALE');
    // Everyone who wrote a draft since the version in force is an author.
    const authored = await tx.lms_governance_drafts.findFirst({
      where: {
        ...scope,
        base_version: draft.base_version,
        author_id: approval.personId,
      },
      select: { id: true },
    });
    if (authored) unavailable('GOVERNANCE_SELF_APPROVAL_DENIED');
  }

  private async draft(
    client: Pick<
      Prisma.TransactionClient,
      'lms_governance_drafts' | 'lms_governance_draft_returns'
    >,
    tenantId: string,
    schoolId: string,
    id: string,
  ) {
    // sourceRef is free text on the wire; only a uuid can name a draft.
    if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)) return null;
    const where = { tenant_id: tenantId, organization_id: schoolId };
    const draft = await client.lms_governance_drafts.findFirst({
      where: { ...where, id },
    });
    if (!draft) return null;
    const returned = await client.lms_governance_draft_returns.findFirst({
      where: { ...where, draft_id: id },
      select: { draft_id: true },
    });
    return returned ? null : draft;
  }
}
