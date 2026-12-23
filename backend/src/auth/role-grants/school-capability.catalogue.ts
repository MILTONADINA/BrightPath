/**
 * Feature 30 FR-072: the closed school-capability catalogue. The one reader
 * answers only for an id listed here, with the second-factor condition listed
 * for it. It ships empty, so the reader answers no for everything; the issue
 * route fills it with the grantable rows of OWNER-GRANT-001 (provisional).
 */
export const SCHOOL_CAPABILITIES: Readonly<
  Record<string, { spec: string; mfa: 'REQUIRED' | 'NONE' }>
> = Object.freeze({});

/** Ids one person may not hold together at one school (refused at issue). */
export const SCHOOL_CAPABILITY_PAIRS: ReadonlyArray<
  readonly [string, string]
> = [];

export type SchoolCapability = string;

/** An own-property check: an inherited name such as "constructor" never passes. */
export function isSchoolCapability(value: string): boolean {
  return Object.prototype.hasOwnProperty.call(SCHOOL_CAPABILITIES, value);
}
