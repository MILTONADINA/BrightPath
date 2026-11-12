import { Module } from '@nestjs/common';

/** Injection token for the source that says who may answer for an applicant. */
export const ADMISSIONS_RESPONDENT_AUTHORITY = Symbol(
  'ADMISSIONS_RESPONDENT_AUTHORITY',
);

/** The applicant-side operations this port authorizes. */
export type RespondentOperation =
  | 'BP-OFFER-RESPOND-001'
  | 'BP-APPLICATION-WITHDRAW-001';

/** Why a principal may act for the applicant. Stored with the recorded fact. */
export type RespondentAuthorityBasis = 'APPLICANT' | 'REPRESENTATIVE';

export type RespondentAuthority =
  | { allowed: true; basis: RespondentAuthorityBasis }
  | { allowed: false };

/**
 * Who may respond to an offer or withdraw an application (FR-007, FR-009). Only
 * the current applicant or an authorized representative of that applicant may
 * answer; the applicant identity ceremonies belong to feature 05
 * (BP-APPLICATION-SUBMIT-001), which has no binding yet. A staff role, a payer, a
 * guardian with no representative authority, or a contact match never answers
 * this question with ALLOW. The port is per application, tenant and school.
 */
export interface AdmissionsRespondentAuthorityPort {
  resolve(
    tenantId: string,
    organizationId: string,
    applicationId: string,
    principalId: string,
    operation: RespondentOperation,
  ): Promise<RespondentAuthority>;
}

/**
 * The only binding. No applicant actor model exists, so every principal is
 * denied: an unrelated guardian or payer, staff acting for convenience and the
 * applicant alike, until a reviewed feature-05 source replaces this provider.
 */
export class NoAdmissionsRespondentAuthority implements AdmissionsRespondentAuthorityPort {
  resolve(): Promise<RespondentAuthority> {
    return Promise.resolve({ allowed: false });
  }
}

/** Binds the deny-all respondent authority for the response and withdrawal modules. */
@Module({
  providers: [
    {
      provide: ADMISSIONS_RESPONDENT_AUTHORITY,
      useClass: NoAdmissionsRespondentAuthority,
    },
  ],
  exports: [ADMISSIONS_RESPONDENT_AUTHORITY],
})
export class AdmissionsRespondentAuthorityModule {}
