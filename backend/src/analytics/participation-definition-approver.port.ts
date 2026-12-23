import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

/** FR-013: the family, as spelled on the closed list of approver families. */
export const PARTICIPATION_DEFINITION_APPROVER_FAMILY =
  'analytics.participation_definition';

/** A2: supplied by the shared school-named approver issuer, never a role label. */
export abstract class ParticipationDefinitionApprover {
  abstract isNamedApprover(
    schoolOrInstitutionId: string,
    family: typeof PARTICIPATION_DEFINITION_APPROVER_FAMILY,
    personId: string,
    /** The publishing transaction, so a withdrawal cannot slip past the write. */
    tx?: Prisma.TransactionClient,
  ): Promise<boolean>;
}

@Injectable()
export class RefuseParticipationDefinitionApprover extends ParticipationDefinitionApprover {
  isNamedApprover(): Promise<boolean> {
    return Promise.resolve(false);
  }
}

/** FR-018: whether the school has named anyone at all, for the prompt. */
export abstract class ParticipationDefinitionApproverDirectory {
  abstract hasNamedApprover(
    schoolOrInstitutionId: string,
    family: typeof PARTICIPATION_DEFINITION_APPROVER_FAMILY,
  ): Promise<boolean>;
}

@Injectable()
export class RefuseParticipationDefinitionApproverDirectory extends ParticipationDefinitionApproverDirectory {
  hasNamedApprover(): Promise<boolean> {
    return Promise.resolve(false);
  }
}
