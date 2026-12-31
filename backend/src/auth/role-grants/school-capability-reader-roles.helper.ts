import {
  isSchoolRole,
  rolesHolding,
  type SchoolRole,
} from './first-school-role.catalogue';
import { SCHOOL_CAPABILITIES } from './school-capability.catalogue';

/** The school roles that hold a catalogued id through the reader (FR-072). */
export function readerRolesHolding(capability: string): SchoolRole[] {
  if (SCHOOL_CAPABILITIES[capability]?.namedOnly) return [];
  return rolesHolding(capability).filter(isSchoolRole);
}
