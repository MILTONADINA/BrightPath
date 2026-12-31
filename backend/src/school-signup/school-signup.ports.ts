import type { InstitutionType } from '../organization/organization-institutions-taxonomy.constants';

export interface SchoolSignupInput {
  name: string;
  country_code: string;
  institution_type: InstitutionType;
  topology: 'standalone' | 'group';
  expected_student_count: number;
}
export interface SignupScope {
  signupId: string;
  tenantId: string;
  rootOrganizationId: string;
  organizationId: string;
  schoolId: string;
}
export interface SignupResult extends SignupScope {
  grantId: string;
  duplicateReviewRequired: boolean;
  trialStartsAt: string;
  trialEndsAt: string;
}
export interface SignupPolicy {
  version: number;
  maxSchoolsPerPerson: number;
  maxSchoolsPerEmail: number;
  duplicateNameAction: 'flag';
}
export interface SignupReplay {
  request: string;
  result: SignupResult;
}
/** All methods and both effect ports MUST use this one transaction connection. */
export interface SignupTransaction<Tx> {
  connection: Tx;
  lock(resources: string[]): Promise<void>;
  replay(subject: string, idempotencyKey: string): Promise<SignupReplay | null>;
  policy(): Promise<SignupPolicy>;
  counts(
    subject: string,
    email: string,
  ): Promise<{ person: number; email: number }>;
  decision(
    subject: string,
    email: string,
    idempotencyKey: string,
  ): Promise<string | null>;
  duplicate(normalizedName: string, country: string): Promise<boolean>;
  /** This founder or owner email already opened the same named school. */
  ownDuplicate(
    subject: string,
    email: string,
    normalizedName: string,
    country: string,
  ): Promise<boolean>;
  create(input: SchoolSignupInput): Promise<SignupScope>;
  bindFounder(scope: SignupScope, subject: string): Promise<void>;
  grantFounder(scope: SignupScope, subject: string): Promise<string>;
  finish(input: {
    subject: string;
    email: string;
    idempotencyKey: string;
    request: string;
    policyVersion: number;
    decisionId: string | null;
    normalizedName: string;
    country: string;
    expectedStudentCount: number;
    result: SignupResult;
  }): Promise<void>;
}
export interface SchoolSignupStore<Tx> {
  transaction<T>(work: (tx: SignupTransaction<Tx>) => Promise<T>): Promise<T>;
}
/** Supplied by the person/email builder; never accept body email or verified=true. */
export interface SignupIdentityPort<Tx> {
  confirmedEmail(tx: Tx, sessionSubject: string): Promise<string | null>;
}
/** BP-SAAS-TRIAL-001: no nested transaction, network call, or after-commit effect. */
export interface SignupTrialPort<Tx> {
  open(
    tx: Tx,
    input: SignupScope & {
      founderSubject: string;
      verifiedEmail: string;
      countryCode: string;
      expectedStudentCount: number;
      duplicateReviewRequired: boolean;
      operatorDecisionId: string | null;
    },
  ): Promise<{ startsAt: Date; endsAt: Date }>;
}
export interface SignupAdmissionPort {
  assertPractice(): void;
}

/** The authority owner supplies a server-held grantor, never the applicant.
 * Must revalidate candidate founder authorization in this transaction, fail
 * closed without it, and return an existing authorized non-founder subject.
 * This is NOT permission to mint a platform principal or reuse an operator session.
 */
export interface SignupGrantAuthorityPort<Tx> {
  authorize(
    tx: Tx,
    scope: SignupScope,
    founderSubject: string,
  ): Promise<string>;
}

/** One-use first-administrator issuer; authority is a published policy, not a person. */
export interface SignupFounderIssuerPort<Tx> {
  issue(tx: Tx, scope: SignupScope, founderSubject: string): Promise<string>;
}
