import { PartialType } from '@nestjs/swagger';
import { CreateLmsAssignmentDto } from './create-lms-assignment.dto';

/**
 * Body for PATCH /lms/assignments/:id. Every field is optional; the portal
 * sends a partial LMSAssignment (e.g. `{ is_published: false }`). Server-owned
 * columns are never accepted.
 */
export class UpdateLmsAssignmentDto extends PartialType(
  CreateLmsAssignmentDto,
) {}
