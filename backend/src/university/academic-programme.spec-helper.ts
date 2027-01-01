/** An explicit academic programme, independent of the enrolment programme key. */
export function academicProgramme(
  id: string,
  tenant_id: string,
  organization_id: string,
) {
  return {
    id,
    tenant_id,
    academic_departments: {
      tenant_id,
      faculties: { tenant_id, organization_id },
    },
  };
}
