import { Injectable } from '@nestjs/common';

/** A2: supplied by the shared school-named approver issuer, never a role label. */
export abstract class ParticipationDefinitionApprover {
  abstract isNamedApprover(
    schoolOrInstitutionId: string,
    family: 'participation_indicator_definition',
    personId: string,
  ): Promise<boolean>;
}

@Injectable()
export class RefuseParticipationDefinitionApprover extends ParticipationDefinitionApprover {
  isNamedApprover(): Promise<boolean> {
    return Promise.resolve(false);
  }
}
