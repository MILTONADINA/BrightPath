import { PartialType } from '@nestjs/swagger';
import { DepartmentsCreateDepartmentDto } from './create-department.dto';

// The qualified name stops Swagger exposing the university chair/faculty patch
// instead of this module's school/head/budget fields.
export class DepartmentsUpdateDepartmentDto extends PartialType(
  DepartmentsCreateDepartmentDto,
) {}
