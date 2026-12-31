import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { lockSchoolGrants } from '../../auth/role-grants/role-grant-rules.helper';
import { PrismaService } from '../../prisma/prisma.service';
import { LmsLifecycleApprovers } from '../lms-lifecycle-approvers';
import { currentStaffAuthorityVersion } from '../lms-staff-authority.helper';
import {
  accessScope,
  canonical,
  unavailable,
  LMS_ACCESS_ADMISSION,
  type AccessActor,
  type AccessAdmissionPort,
  type AccessFamily,
} from './access-governance';

export interface AccessProposal {
  operation: string;
  family: AccessFamily;
  /** The exact decision: what is drafted is what may later be published. */
  content: { intentId: string; baseVersion: number };
  /** People and learners the decision is about; none of them may draft it. */
  subjects: { personId?: string; studentId?: string };
}
export interface AccessDraftReceipt {
  id: string;
  version: number;
  stage: 'draft';
}

/**
 * FR-009.c: the requester of an access decision is the signed-in author of a
 * stored, append-only draft. A second, named person publishes it unchanged.
 */
@Injectable()
export class LmsAccessDrafts {
  constructor(
    private readonly prisma: PrismaService,
    private readonly approvers: LmsLifecycleApprovers,
    @Inject(LMS_ACCESS_ADMISSION)
    private readonly admission: AccessAdmissionPort,
  ) {}

  /** Without a draft id the actor drafts; with one, the actor publishes it. */
  async twoPerson<T>(
    actor: AccessActor,
    proposal: AccessProposal,
    draftId: string | undefined,
    publish: (requestedBy: string) => Promise<T>,
  ): Promise<T | AccessDraftReceipt> {
    if (!draftId) return this.draft(actor, proposal);
    return publish(await this.requester(actor, proposal, draftId));
  }

  private draft(
    actor: AccessActor,
    proposal: AccessProposal,
  ): Promise<AccessDraftReceipt> {
    const content = canonical(proposal.content);
    return this.locked(actor, proposal.operation, async (tx) => {
      await this.requireStaff(tx, actor, actor.userId);
      await this.refuseSubject(tx, actor, proposal.subjects);
      const scope = accessScope(actor);
      const prior = await tx.lms_access_drafts.findFirst({
        where: {
          ...scope,
          operation_id: proposal.operation,
          intent_id: proposal.content.intentId,
        },
      });
      if (
        prior &&
        (prior.drafter_id !== actor.userId || prior.content !== content)
      )
        unavailable('LMS.ACCESS.INTENT_CONFLICT');
      const row =
        prior ??
        (await tx.lms_access_drafts.create({
          data: {
            ...scope,
            operation_id: proposal.operation,
            intent_id: proposal.content.intentId,
            version_no: proposal.content.baseVersion + 1,
            drafter_id: actor.userId,
            content,
          },
        }));
      return { id: row.id, version: row.version_no, stage: 'draft' };
    });
  }

  /** The drafter of this exact proposal in this school, never the actor. */
  private requester(
    actor: AccessActor,
    proposal: AccessProposal,
    draftId: string,
  ): Promise<string> {
    return this.locked(actor, proposal.operation, async (tx) => {
      // Before the draft is read: an unnamed person learns nothing about it.
      if (
        !(await this.approvers.isNamedApprover(
          actor.organizationId,
          proposal.family,
          actor.userId,
          tx,
        ))
      )
        throw new ForbiddenException({
          code: 'LMS.ACCESS.NAMED_APPROVER_REQUIRED',
        });
      const draft = await tx.lms_access_drafts.findFirst({
        where: {
          ...accessScope(actor),
          operation_id: proposal.operation,
          id: draftId,
        },
      });
      if (!draft) throw new NotFoundException();
      if (draft.drafter_id === actor.userId)
        throw new ForbiddenException({
          code: 'LMS.ACCESS.SELF_APPROVAL_DENIED',
        });
      if (draft.content !== canonical(proposal.content))
        unavailable('LMS.ACCESS.INTENT_CONFLICT');
      await this.requireStaff(tx, actor, draft.drafter_id);
      return draft.drafter_id;
    });
  }

  /** School lock first, then the admission fence, on one transaction. */
  private locked<T>(
    actor: AccessActor,
    operation: string,
    work: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return this.prisma.$transaction(
      async (tx) => {
        await lockSchoolGrants(tx, actor.tenantId, actor.organizationId);
        if (!(await this.admission.isAdmitted(actor, operation, tx)))
          unavailable('LMS.ACCESS.OPERATION_NOT_AVAILABLE');
        return work(tx);
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );
  }

  /** The drafting rule of the governed LMS records: current staff of the school. */
  private async requireStaff(
    tx: Prisma.TransactionClient,
    actor: AccessActor,
    personId: string,
  ): Promise<void> {
    const person = await tx.profiles.findFirst({
      where: {
        tenant_id: actor.tenantId,
        id: personId,
        status: 'active',
        archived_at: null,
      },
      select: { id: true },
    });
    const authority =
      person &&
      (await currentStaffAuthorityVersion(
        tx,
        actor.tenantId,
        personId,
        actor.organizationId,
      ));
    if (!authority) unavailable('LMS.ACCESS.DRAFTER_NOT_FOUND');
  }

  private async refuseSubject(
    tx: Prisma.TransactionClient,
    actor: AccessActor,
    { personId, studentId }: AccessProposal['subjects'],
  ): Promise<void> {
    const student = studentId
      ? await tx.students.findFirst({
          where: { ...accessScope(actor), id: studentId, deleted_at: null },
          select: { profile_id: true },
        })
      : null;
    if (personId === actor.userId || student?.profile_id === actor.userId)
      throw new ForbiddenException({
        code: 'LMS.ACCESS.SELF_APPROVAL_DENIED',
      });
  }
}
