import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import type { Tx } from './employment-appeal.helper';
import { commitDecisionInTransaction } from './employment-decision-commit.helper';
import {
  recordWaiverInTransaction,
  submitResponseInTransaction,
} from './employment-response.helper';
import {
  assertExactlyOneMatter,
  assertMatterFitsKind,
} from './employment-decision.rules';
import {
  EmploymentDecisionCommitDto,
  EmploymentResponseSubmitDto,
  EmploymentResponseWaiverDto,
} from './dto/employment-decision.dto';

const SERIALIZABLE = {
  isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
};

/**
 * feature-16 FR-006 and US-16.3: commit a high-impact decision only through the
 * approved human process. Every gate is evaluated at effect time inside one
 * serializable transaction; an unmet gate refuses with 422 and the unmet gates
 * enumerated, before any write, so case evidence is preserved. A committed decision
 * advances exactly one state (FR-021) and ends no employment (FR-007).
 */
@Injectable()
export class EmploymentDecisionService {
  constructor(private prisma: PrismaService) {}

  commit(
    staffId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    dto: EmploymentDecisionCommitDto,
    actorUserId: string,
  ) {
    assertExactlyOneMatter(dto.finding_id, dto.redundancy_proposal_id);
    assertMatterFitsKind(dto.decision_kind, dto.redundancy_proposal_id);
    return this.run((tx) =>
      commitDecisionInTransaction(
        tx,
        staffId,
        tenantId,
        scope,
        dto,
        actorUserId,
      ),
    );
  }

  submitResponse(
    staffId: string,
    tenantId: string,
    dto: EmploymentResponseSubmitDto,
    actorUserId: string,
  ) {
    assertExactlyOneMatter(dto.finding_id, dto.redundancy_proposal_id);
    return this.run((tx) =>
      submitResponseInTransaction(tx, staffId, tenantId, dto, actorUserId),
    );
  }

  recordWaiver(
    staffId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    dto: EmploymentResponseWaiverDto,
    actorUserId: string,
  ) {
    assertExactlyOneMatter(dto.finding_id, dto.redundancy_proposal_id);
    return this.run((tx) =>
      recordWaiverInTransaction(tx, staffId, tenantId, scope, dto, actorUserId),
    );
  }

  private async run<T>(work: (tx: Tx) => Promise<T>): Promise<T> {
    try {
      return await this.prisma.$transaction(work, SERIALIZABLE);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new DomainException(
          ErrorCode.EMPLOYMENT_INTENT_CONFLICT,
          'This intent or case state was already recorded',
        );
      }
      throw error;
    }
  }
}
