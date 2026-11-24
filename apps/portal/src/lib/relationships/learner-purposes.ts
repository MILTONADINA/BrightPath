/**
 * Feature 21 purpose projection for the parent portal (G-04, P-02).
 *
 * A guardian relationship is learner- AND purpose-specific
 * (`docs/architecture/RBAC.md:49-52`, matrix rules R3/R4/R7): it is not a
 * tenant role, and one purpose never implies another. The backend projects
 * `guardian` to attendance and the learner summary, and `payer` to the
 * delegated fees/payments; `sponsor`, `pickup`, `emergency_contact` and
 * `communication` project neither. Grades stay denied to every guardian in the
 * first profile (feature-01 FR-014, matrix R17).
 *
 * Everything an unknown, empty or legacy purpose would grant is denied: a
 * missing purposes read is an absence of authority, never a default grant
 * (matrix R2/R13 — no consent is inferred from a legacy flag).
 */

export type LearnerPurpose =
    | "guardian"
    | "payer"
    | "sponsor"
    | "pickup"
    | "emergency_contact"
    | "communication";

export interface LearnerCapabilities {
    /** `guardian` projects attendance for the learner. */
    canViewAttendance: boolean;
    /** `payer` projects the delegated fee obligations. */
    canViewFees: boolean;
    /** Settling those obligations is the same `payer` purpose. */
    canMakePayments: boolean;
    /** FR-014: no guardian sees grades in the first profile. */
    canViewGrades: boolean;
}

/** Deny-by-default capability set: what an unknown purpose buys. */
const DENIED: LearnerCapabilities = Object.freeze({
    canViewAttendance: false,
    canViewFees: false,
    canMakePayments: false,
    canViewGrades: false,
});

/** The capabilities the held purposes actually project at this learner. */
export function learnerCapabilities(
    purposes: readonly string[] | null | undefined,
): LearnerCapabilities {
    const held = new Set<string>(Array.isArray(purposes) ? purposes : []);
    const guardian = held.has("guardian");
    const payer = held.has("payer");
    return {
        ...DENIED,
        canViewAttendance: guardian,
        canViewFees: payer,
        canMakePayments: payer,
    };
}

const PURPOSE_LABELS: Readonly<Record<LearnerPurpose, string>> = Object.freeze({
    guardian: "Guardian",
    payer: "Payer",
    sponsor: "Sponsor",
    pickup: "Pickup",
    emergency_contact: "Emergency contact",
    communication: "Communication",
});

/**
 * Human label for one purpose. An unrecognised value is shown verbatim rather
 * than hidden or relabelled, so an unexpected server purpose stays visible.
 */
export function purposeLabel(purpose: string): string {
    return PURPOSE_LABELS[purpose as LearnerPurpose] ?? purpose;
}

/** The purposes worth printing, de-duplicated, in server order. */
export function heldPurposes(purposes: readonly string[] | null | undefined): string[] {
    return [...new Set(Array.isArray(purposes) ? purposes : [])];
}
