import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { PolicyFamily } from './policy-values.helper';

/** A2: the shared grant builder supplies the real binding; roles never substitute. */
export abstract class PolicyApproverPort {
  abstract isNamedApprover(
    schoolOrInstitutionId: string,
    family: PolicyFamily,
    personId: string,
    tenantId?: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean>;
}

@Injectable()
export class RefusingPolicyApprover extends PolicyApproverPort {
  isNamedApprover(
    _schoolOrInstitutionId: string,
    _family: PolicyFamily,
    _personId: string,
  ): Promise<boolean> {
    return Promise.resolve(false);
  }
}
