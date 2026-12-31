import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

/** Feature 30 school-named approver family that owns the research catalogue (FR-025). */
export const RESEARCH_CATALOGUE_APPROVER_FAMILY =
  'university.research_catalogue';

export type ResearchCatalogueApproverDecision =
  'NAMED_APPROVER' | 'APPROVER_NOT_NAMED_YET' | 'APPROVER_NOT_NAMED';

/**
 * Feature 77 FR-025. Only the school-named approver answers here; a role name
 * never does. `decision` has the shape of the feature 30 school-named approver
 * adapter (`NamedApproverService.decision`, which is not on this base), so the
 * binding is `useExisting`. A write passes its transaction, so a withdrawal of
 * the nomination is seen or waits.
 */
export abstract class ResearchCatalogueApproverPort {
  abstract decision(
    schoolId: string,
    family: string,
    personId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<ResearchCatalogueApproverDecision>;
}

/** Fail closed until the feature 30 adapter is bound: nobody is the approver. */
@Injectable()
export class UnboundResearchCatalogueApprover extends ResearchCatalogueApproverPort {
  decision(): Promise<ResearchCatalogueApproverDecision> {
    return Promise.resolve('APPROVER_NOT_NAMED');
  }
}
