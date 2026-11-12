/** Injection token for the source that says which school a public lead is for. */
export const ADMISSIONS_LEAD_INTAKE_TARGET = Symbol(
  'ADMISSIONS_LEAD_INTAKE_TARGET',
);

export interface AdmissionsLeadIntakeTargetScope {
  tenantId: string;
  organizationId: string;
}

/**
 * Server-derived scope of a pre-authentication lead (FR-018, FR-020). A visitor
 * never names a tenant or school: the server maps the approved purpose to exactly
 * one school, or to none. A lead operation is a closed control-plane class, so the
 * mapping needs an independent authorization review before it is bound.
 */
export interface AdmissionsLeadIntakeTarget {
  resolve(purpose: string): Promise<AdmissionsLeadIntakeTargetScope | null>;
}

/** The default: no mapping is approved, so every public submission is refused. */
export class NoAdmissionsLeadIntakeTarget implements AdmissionsLeadIntakeTarget {
  resolve(): Promise<null> {
    return Promise.resolve(null);
  }
}
