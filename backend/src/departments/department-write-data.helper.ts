import type { Prisma } from '@prisma/client';
import type { DepartmentsCreateDepartmentDto } from './dto/create-department.dto';
import type { DepartmentsUpdateDepartmentDto } from './dto/update-department.dto';
import type { BulkDepartmentItemDto } from './dto/bulk-create-departments.dto';

/**
 * Feature 13: the column data of one department write. The tenant comes only
 * from the verified scope and the leaf only from a scope-checked value, never
 * from a body field. INV-CONTRACT-008: `organization_id` is canonical; the
 * legacy `school_id` mirror is not an applied column in this deployment.
 */
export function departmentCreateData(
  tenantId: string,
  organizationId: string,
  data: DepartmentsCreateDepartmentDto | BulkDepartmentItemDto,
): Prisma.departmentsCreateManyInput {
  return {
    tenant_id: tenantId,
    name: data.name,
    code: data.code,
    description: data.description,
    head_of_department_id: data.head_of_department_id,
    organization_id: organizationId,
    budget_allocated: data.budget_allocated,
    is_active: data.is_active ?? true,
  };
}

/** The supplied fields of an update, mapped to their columns. */
export function departmentUpdateData(
  data: DepartmentsUpdateDepartmentDto,
  now: Date = new Date(),
): Prisma.departmentsUncheckedUpdateInput {
  return {
    ...(data.name !== undefined && { name: data.name }),
    ...(data.code !== undefined && { code: data.code }),
    ...(data.description !== undefined && { description: data.description }),
    ...(data.head_of_department_id !== undefined && {
      head_of_department_id: data.head_of_department_id,
    }),
    ...(data.school_id !== undefined && { organization_id: data.school_id }),
    ...(data.budget_allocated !== undefined && {
      budget_allocated: data.budget_allocated,
    }),
    ...(data.is_active !== undefined && { is_active: data.is_active }),
    updated_at: now,
  };
}
