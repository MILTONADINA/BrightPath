import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException, ErrorCode } from '../common/errors';
import { PrismaService } from '../prisma/prisma.service';
import type { AcademicPolicyActor } from './academic-publication-policy-actor.helper';
import { auditPolicy as audit } from './academic-publication-policy-audit.helper';
import { runPolicyIntentOnce } from './academic-publication-policy-intent.helper';
import { AcademicPublicationPolicyDraftDto } from './dto/academic-publication-policy.dto';

type Db = Prisma.TransactionClient;

function scope(actor: AcademicPolicyActor) {
  return { tenant_id: actor.tenantId, organization_id: actor.organizationId };
}

function assertV1(values: AcademicPublicationPolicyDraftDto): void {
  if (
    values.moderation_required ||
    values.appeal_enabled ||
    values.appeal_window_days !== null ||
    values.appeal_evidence_minimum !== null
  ) {
    throw new DomainException(
      ErrorCode.ACADEMIC_POLICY_STAGE_UNAVAILABLE_V1,
      'Moderation and appeal are unavailable in v1 (D3, O-7)',
    );
  }
}

function conflict(): DomainException {
  return new DomainException(
    ErrorCode.ACADEMIC_POLICY_CONFLICT,
    'The policy changed or is already signed or superseded; reload before retrying',
  );
}

@Injectable()
export class AcademicPublicationPolicyService {
  constructor(private readonly prisma: PrismaService) {}

  /** Never substitutes template values for a school's signed policy. */
  async current(actor: AcademicPolicyActor) {
    const policy = await this.prisma.academic_publication_policies.findFirst({
      where: {
        tenant_id: actor.tenantId,
        organization_id: actor.organizationId,
        signed_at: { not: null },
        superseded_at: null,
      },
      orderBy: { version: 'desc' },
    });
    return { policy };
  }

  /** D3/LB-07: prefill only. Never persists or signs a school policy. */
  template() {
    return {
      template: true as const,
      moderation_required: false,
      appeal_enabled: false,
      appeal_window_days: null,
      appeal_evidence_minimum: null,
      bulk_attendance_enabled: false,
      bulk_grade_draft_enabled: false,
    };
  }

  async draft(
    actor: AcademicPolicyActor,
    values: AcademicPublicationPolicyDraftDto,
    intentId?: string,
  ) {
    assertV1(values);
    const effect = async (tx: Db) => {
      const latest = await tx.academic_publication_policies.findFirst({
        where: scope(actor),
        orderBy: { version: 'desc' },
      });
      const row = await tx.academic_publication_policies.create({
        data: {
          ...scope(actor),
          version: (latest?.version ?? 0) + 1,
          moderation_required: values.moderation_required,
          appeal_enabled: values.appeal_enabled,
          appeal_window_days: values.appeal_window_days,
          appeal_evidence_minimum: values.appeal_evidence_minimum,
          bulk_attendance_enabled: values.bulk_attendance_enabled,
          bulk_grade_draft_enabled: values.bulk_grade_draft_enabled,
          signed_at: null,
          signed_by: null,
          superseded_at: null,
        },
      });
      await audit(tx, actor, row.id, 'academic.policy.draft');
      return row;
    };
    return this.once(actor, 'academic.policy.draft', intentId, values, effect);
  }

  async sign(actor: AcademicPolicyActor, id: string, intentId?: string) {
    const effect = async (tx: Db) => {
      const row = await tx.academic_publication_policies.findFirst({
        where: { ...scope(actor), id },
      });
      if (!row)
        throw new DomainException(
          ErrorCode.ACADEMIC_POLICY_NOT_FOUND,
          'Policy draft not found',
        );
      if (row.signed_at || row.superseded_at) throw conflict();
      assertV1(row);
      // Serializable predicate reads fence concurrent signs, including the
      // first policy (where there is no existing current row to lock).
      const current = await tx.academic_publication_policies.findFirst({
        where: {
          ...scope(actor),
          signed_at: { not: null },
          superseded_at: null,
        },
        orderBy: { version: 'desc' },
      });
      if (current && current.version >= row.version) throw conflict();
      const now = new Date();
      await tx.academic_publication_policies.updateMany({
        where: {
          ...scope(actor),
          signed_at: { not: null },
          superseded_at: null,
        },
        data: { superseded_at: now },
      });
      const updated = await tx.academic_publication_policies.updateMany({
        where: { ...scope(actor), id, signed_at: null, superseded_at: null },
        data: { signed_at: now, signed_by: actor.actorId },
      });
      if (updated.count !== 1) throw conflict();
      await audit(tx, actor, id, 'academic.policy.sign');
      return { ...row, signed_at: now, signed_by: actor.actorId };
    };
    return this.once(actor, 'academic.policy.sign', intentId, { id }, effect);
  }

  /** With a caller intent the effect is recorded with it and replayed. */
  private once<T extends { id: string }>(
    actor: AcademicPolicyActor,
    operation: 'academic.policy.draft' | 'academic.policy.sign',
    intentId: string | undefined,
    payload: unknown,
    effect: (tx: Db) => Promise<T>,
  ) {
    if (!intentId) return this.transaction(effect);
    return runPolicyIntentOnce(
      this.prisma,
      actor,
      operation,
      intentId,
      payload,
      effect,
      conflict,
    );
  }

  private async transaction<T>(effect: (tx: Db) => Promise<T>): Promise<T> {
    try {
      return await this.prisma.$transaction(effect, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === 'P2002' || error.code === 'P2034')
      )
        throw conflict();
      throw error;
    }
  }
}
