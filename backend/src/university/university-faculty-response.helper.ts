export const universityFacultySelect = {
  id: true,
  faculty_name: true,
  faculty_code: true,
  is_active: true,
  dean_id: true,
  description: true,
  established_year: true,
  created_at: true,
  updated_at: true,
  staff: {
    select: { users: { select: { first_name: true, last_name: true } } },
  },
} as const;

export function mapUniversityFaculty(faculty: {
  id: string;
  faculty_name: string;
  faculty_code: string;
  is_active: boolean;
  dean_id: string | null;
  description: string | null;
  established_year: number | null;
  created_at: Date;
  updated_at: Date;
  staff?: {
    users: { first_name: string | null; last_name: string | null } | null;
  } | null;
}) {
  return {
    id: faculty.id,
    name: faculty.faculty_name,
    code: faculty.faculty_code,
    is_active: faculty.is_active,
    dean_id: faculty.dean_id,
    description: faculty.description,
    established_year: faculty.established_year,
    dean: faculty.staff?.users
      ? {
          first_name: faculty.staff.users.first_name ?? '',
          last_name: faculty.staff.users.last_name ?? '',
        }
      : null,
    created_at: faculty.created_at,
    updated_at: faculty.updated_at,
  };
}
