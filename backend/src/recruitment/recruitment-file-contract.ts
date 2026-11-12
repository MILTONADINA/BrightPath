/** What the separate file contract reports for one file reference (FR-013). */
export interface RecruitmentFileState {
  /** The reference is authorized for this tenant, school and purpose right now. */
  authorized: boolean;
  /** Scan/quarantine state; only `usable` admits the reference. */
  status: string;
}

/**
 * Port to the separate file contract (OWNER-FILE-001: reservation, quarantine,
 * scan). Recruitment never stores a file or a URL; it accepts a reference only
 * while that contract reports it authorized and usable.
 */
export abstract class RecruitmentFileContract {
  abstract usability(
    tenantId: string,
    organizationId: string,
    reference: string,
  ): Promise<RecruitmentFileState>;
}

/**
 * The only binding today. The file contract has no scan or quarantine state on
 * this branch, so no reference can be proven usable: every reference is refused
 * (fail closed) until a real contract is bound.
 */
export class UnverifiedRecruitmentFileContract extends RecruitmentFileContract {
  usability(): Promise<RecruitmentFileState> {
    return Promise.resolve({ authorized: false, status: 'unverified' });
  }
}
