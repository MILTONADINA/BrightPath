import type { Prisma } from '@prisma/client';

type CreatedDepartment = Prisma.academic_departmentsGetPayload<{
  include: { faculties: { select: { faculty_name: true } } };
}>;

type UpdatedDepartment = Prisma.academic_departmentsGetPayload<{
  include: {
    faculties: { select: { faculty_name: true } };
    users_academic_departments_chair_idTousers: {
      select: { first_name: true; last_name: true };
    };
  };
}>;

/** The response UniversityDepartmentsMutationsService.createDepartment returns. */
export function createdDepartmentView(department: CreatedDepartment) {
  return {
    id: department.id,
    name: department.name,
    code: department.code,
    description: department.description,
    faculty_id: department.faculty_id,
    chair_id: department.chair_id,
    is_active: department.is_active,
    faculty: department.faculties
      ? { name: department.faculties.faculty_name }
      : null,
    chair: null,
    created_at: department.created_at,
    updated_at: department.updated_at,
  };
}

/** The response UniversityDepartmentsMutationsService.updateDepartment returns. */
export function updatedDepartmentView(updated: UpdatedDepartment) {
  return {
    id: updated.id,
    name: updated.name,
    code: updated.code,
    description: updated.description,
    faculty_id: updated.faculty_id,
    chair_id: updated.chair_id,
    is_active: updated.is_active,
    faculty: updated.faculties
      ? { name: updated.faculties.faculty_name }
      : null,
    chair: updated.users_academic_departments_chair_idTousers
      ? {
          first_name:
            updated.users_academic_departments_chair_idTousers.first_name ??
            '',
          last_name:
            updated.users_academic_departments_chair_idTousers.last_name ??
            '',
        }
      : null,
    created_at: updated.created_at,
    updated_at: updated.updated_at,
  };
}
