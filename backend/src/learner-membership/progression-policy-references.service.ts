import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { roleGrantDigest } from '../auth/role-grants/role-grant-rules.helper';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import { PrismaService } from '../prisma/prisma.service';
import { writeLearnerMembershipAudit } from './learner-membership-audit.helper';
import { intentReusedWithDifferentRequest } from './learner-membership-errors.helper';
import { requirePolicyAuthor } from './progression-policy-author.helper';
import type { ProgressionPolicyActor } from './progression-policy-contract';
import { refusingWithoutEffect } from './progression-policy-effect.helper';
import {
  pageOfReferences,
  referenceView,
  schoolOf,
  type PolicyReferenceInput,
  type PolicyReferenceKind,
} from './progression-policy-references.helper';

/** FR-012 (f): the school's own policy references. Added and listed, never edited. */
@Injectable()
export class ProgressionPolicyReferencesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly approvers: NamedApproverService,
  ) {}

  add(actor: ProgressionPolicyActor, input: PolicyReferenceInput) {
    const { intent_id, kind, title, body } = input;
    const digest = roleGrantDigest('progression.policy.reference', {
      ...{ kind, title, body, intent_id },
      actor_id: actor.actorId,
    });
    const where = schoolOf(actor);
    return refusingWithoutEffect(() =>
      withNaturalKeyLock(
        this.prisma,
        'progression-policy-school',
        [actor.tenantId, actor.organizationId],
        async (tx) => {
          await requirePolicyAuthor(tx, actor, this.approvers);
          const stored = await tx.progression_policy_references.findFirst({
            where: { ...where, intent_id },
          });
          if (stored) {
            if (stored.request_digest !== digest)
              throw intentReusedWithDifferentRequest();
            return referenceView(stored);
          }
          const last = await tx.progression_policy_references.findFirst({
            where,
            orderBy: { reference_no: 'desc' },
            select: { reference_no: true },
          });
          const row = await tx.progression_policy_references.create({
            data: {
              ...where,
              reference_no: (last?.reference_no ?? 0) + 1,
              kind,
              // Unique across schools: a stale choice never fits another school.
              code: `${kind}_${randomUUID().replaceAll('-', '').slice(0, 20)}`,
              title,
              body,
              added_by: actor.actorId,
              intent_id,
              request_digest: digest,
            },
          });
          await writeLearnerMembershipAudit(
            tx,
            actor,
            'progression.policy.reference.added',
            'ProgressionPolicyReference',
            row.id,
            { kind, code: row.code, intent_id },
          );
          return referenceView(row);
        },
      ),
    );
  }

  list(
    actor: ProgressionPolicyActor,
    query: { kind?: PolicyReferenceKind; limit?: number; before?: number },
  ) {
    return refusingWithoutEffect(() =>
      this.prisma.$transaction(async (tx) => {
        await requirePolicyAuthor(tx, actor, this.approvers);
        return pageOfReferences(tx, actor, {
          ...query,
          limit: query.limit ?? 50,
        });
      }),
    );
  }
}
