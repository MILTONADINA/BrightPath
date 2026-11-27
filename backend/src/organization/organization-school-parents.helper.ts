export interface SchoolParentInfo {
  id: string;
  user_id: string | null;
  full_name: string;
  email: string | null;
  phone: string;
  relationship: string | null;
}

/** The narrow guardian projection loaded by `getSchoolParents`. */
export interface SchoolParentGuardianRow {
  id: string;
  user_id: string | null;
  first_name: string;
  last_name: string;
  email: string | null;
  phone_primary: string;
  student_guardians: { relationship: string | null }[];
}

/** Serializes one scoped guardian row into the school-parents read model. */
export function toSchoolParentInfo(
  guardian: SchoolParentGuardianRow,
): SchoolParentInfo {
  return {
    id: guardian.id,
    user_id: guardian.user_id,
    full_name: `${guardian.first_name} ${guardian.last_name}`.trim(),
    email: guardian.email,
    phone: guardian.phone_primary,
    relationship: guardian.student_guardians[0]?.relationship ?? '',
  };
}
