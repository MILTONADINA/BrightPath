export const RESEARCH_PROJECT_RELATIONS = {
  staff_research_projects_supervisor_idTostaff: {
    select: { id: true, profiles: { select: { full_name: true } } },
  },
  staff_research_projects_co_supervisor_idTostaff: {
    select: { id: true, profiles: { select: { full_name: true } } },
  },
  student_program_enrollments: {
    select: {
      id: true,
      registration_number: true,
      students: { select: { profiles: { select: { full_name: true } } } },
      programs: { select: { program_name: true } },
    },
  },
} as const;

export function shapeResearchProject(row: Record<string, unknown>) {
  const {
    staff_research_projects_supervisor_idTostaff: supervisor,
    staff_research_projects_co_supervisor_idTostaff: co_supervisor,
    ...rest
  } = row;
  return { ...rest, supervisor, co_supervisor };
}
