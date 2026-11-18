import { APP_ROLES, type AppRole } from '../../auth/app-roles';

/**
 * BPB-TERTIARY-ADMISSION-PROGRESSION (feature 84) capability vocabulary.
 *
 * Each tertiary operation names the capability that authorises it. A title,
 * rank or rendered screen never authorises a transition (INV-AUTHZ-001): the
 * grant table below is the only place a role is mapped to a capability, it is
 * deny-by-default (a capability with no entry, or an unknown capability,
 * grants nothing) and OWNER-GRANT-001 (the role-to-capability catalogue) is
 * still undecided, so every entry is a narrow STAND-IN that the owner decision
 * may replace without touching a route.
 *
 * Independence the spec asks for is encoded by disjoint grants: the actor who
 * decides admission is not the actor who submits it, discontinuation and
 * restriction need a different grant than standing, the certificate issuer is
 * not the registrar, and the protected deferral reason has its own grant.
 */
export const TERTIARY_CAPABILITIES = [
  'tertiary.policy.publish',
  'tertiary.programme.publish',
  'tertiary.programme.inquiry',
  'tertiary.application.submit',
  'tertiary.application.review',
  'tertiary.offer.respond',
  'tertiary.equivalency.evaluate',
  'tertiary.waitlist.manage',
  'tertiary.enrolment.create',
  'tertiary.progression.decide',
  'tertiary.progression.discontinue',
  'tertiary.deferral.decide',
  'tertiary.deferral.reason.read',
  'tertiary.learner.status.read',
  'tertiary.clearance.record',
  'tertiary.clearance.restrict',
  'tertiary.award.classify',
  'tertiary.award.record',
  'tertiary.ceremony.manage',
  'tertiary.ceremony.attendance.record',
  'tertiary.certificate.issue',
  'tertiary.alumni.invite',
] as const;
export type TertiaryCapability = (typeof TERTIARY_CAPABILITIES)[number];

const R = APP_ROLES;
const REGISTRARS: readonly AppRole[] = [R.REGISTRAR, R.TVET_REGISTRAR];
const ISSUERS: readonly AppRole[] = [
  R.VICE_CHANCELLOR,
  R.DEPUTY_VICE_CHANCELLOR,
];

export const TERTIARY_CAPABILITY_GRANTS: Readonly<
  Record<TertiaryCapability, readonly AppRole[]>
> = {
  'tertiary.policy.publish': REGISTRARS,
  'tertiary.programme.publish': REGISTRARS,
  'tertiary.programme.inquiry': [...REGISTRARS, R.ADMIN, R.SCHOOL_ADMIN],
  'tertiary.application.submit': REGISTRARS,
  'tertiary.application.review': [R.DEAN, R.ASSOCIATE_DEAN, R.HOD, R.HOD_TVET],
  'tertiary.offer.respond': REGISTRARS,
  'tertiary.equivalency.evaluate': REGISTRARS,
  'tertiary.waitlist.manage': REGISTRARS,
  'tertiary.enrolment.create': REGISTRARS,
  'tertiary.progression.decide': [R.DEAN, R.ASSOCIATE_DEAN],
  'tertiary.progression.discontinue': ISSUERS,
  'tertiary.deferral.decide': [R.DEAN, R.ASSOCIATE_DEAN, R.REGISTRAR],
  'tertiary.deferral.reason.read': [R.DEAN],
  'tertiary.learner.status.read': [
    ...REGISTRARS,
    R.DEAN,
    R.ASSOCIATE_DEAN,
    R.ADMIN,
    R.SCHOOL_ADMIN,
  ],
  'tertiary.clearance.record': [...REGISTRARS, R.UNIVERSITY_BURSAR],
  'tertiary.clearance.restrict': ISSUERS,
  'tertiary.award.classify': [R.EXAM_OFFICER, R.REGISTRAR],
  'tertiary.award.record': REGISTRARS,
  'tertiary.ceremony.manage': REGISTRARS,
  'tertiary.ceremony.attendance.record': [R.ADMIN, R.SCHOOL_ADMIN],
  'tertiary.certificate.issue': ISSUERS,
  'tertiary.alumni.invite': REGISTRARS,
};

/** Roles granted a capability; an unknown capability yields no role (deny). */
export function rolesForTertiaryCapability(
  capability: string,
): readonly AppRole[] {
  return (
    (TERTIARY_CAPABILITY_GRANTS as Record<string, readonly AppRole[]>)[
      capability
    ] ?? []
  );
}
