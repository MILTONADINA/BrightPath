import { ForbiddenException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { AuthorizationSnapshot } from './authorization-snapshot.helper';
import { AuthorizationSnapshotService } from './authorization-snapshot.service';
import {
  claimEffect,
  effectDigest,
  settleEffect,
} from './ceremony-effect.helper';
import { decideSplit, type RecordMove } from './identity-link-policy.helper';

export interface SplitInput {
  evidence_refs: string[];
  moves: Array<{
    record_type: string;
    record_id: string;
    settled: boolean;
    settled_reassignment_approved?: boolean;
  }>;
  intent_id: string;
}

/**
 * FR-008 / US-05.6: an evidence-reviewed split of a mistaken merge. The case
 * records per-record provenance and the explicit reassignment plan, and fences
 * every session of the source principal in the same transaction. A retry with
 * the same intent replays the same case (never a second person); a settled
 * record is never moved without explicit reviewer approval. Applying each
 * move belongs to the owning domain and is out of this operation.
 */
@Injectable()
export class IdentityRepairService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authz: AuthorizationSnapshotService,
  ) {}

  async split(
    s: AuthorizationSnapshot,
    sourcePrincipalId: string,
    input: SplitInput,
  ): Promise<{ id: string; status: 'split_recorded' }> {
    // INV-TENANCY-012: a missing tenant is refused, never coerced to ''.
    const tenantId = s.tenantId;
    if (!tenantId) {
      throw new ForbiddenException('Tenant context required');
    }
    this.authz.require(s, {
      capability: 'identity.repair.split',
      tenantId,
      leafSchoolId: s.leafSchoolId,
      minimumAssurance: 'aal2',
    });
    const moves: RecordMove[] = input.moves.map((m) => ({
      recordType: m.record_type,
      recordId: m.record_id,
      settled: m.settled,
      settledReassignmentApproved: m.settled_reassignment_approved,
    }));
    const decision = decideSplit({
      sourcePrincipalId,
      evidenceRefs: input.evidence_refs,
      moves,
      reviewerPrincipalId: s.subjectId,
    });
    if (!decision.ok) {
      throw new DomainException(
        ErrorCode.AUTH_CEREMONY_REFUSED,
        'The split plan was refused.',
        {
          reason: decision.reason,
        },
      );
    }
    const key = {
      operation: 'auth.identities.split' as const,
      actorId: s.subjectId,
      scope: tenantId,
      intentId: input.intent_id,
      digest: effectDigest({
        sourcePrincipalId,
        evidence: input.evidence_refs,
        moves,
      }),
    };
    return this.prisma.$transaction(async (tx) => {
      const claim = await claimEffect(tx, key);
      if (claim.kind === 'replay' && claim.resultRef) {
        return { id: claim.resultRef, status: 'split_recorded' as const };
      }
      const source = await tx.public_users.findFirst({
        where: { id: sourcePrincipalId, tenant_id: tenantId },
        select: { id: true },
      });
      if (!source) {
        throw new DomainException(
          ErrorCode.AUTH_CEREMONY_REFUSED,
          'The split plan was refused.',
        );
      }
      const rows = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
        INSERT INTO public.identity_repair_cases
          (tenant_id, source_principal_id, reviewer_principal_id, evidence_refs, moves, intent_id)
        VALUES (${tenantId}::uuid, ${sourcePrincipalId}::uuid, ${s.subjectId}::uuid,
                ${JSON.stringify(input.evidence_refs)}::jsonb, ${JSON.stringify(moves)}::jsonb,
                ${input.intent_id})
        RETURNING id`);
      await tx.$queryRaw(
        Prisma.sql`SELECT public.bff_revoke_all(${sourcePrincipalId}::uuid) AS epoch`,
      );
      await settleEffect(tx, key, rows[0].id);
      return { id: rows[0].id, status: 'split_recorded' as const };
    });
  }
}
