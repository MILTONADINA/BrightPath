import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { BulkImportStudentsDto } from './dto/bulk-import-students.dto';
import { StudentsService } from './students.service';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

/** Forward a validated bulk-import DTO with caller-derived tenant context. */
export function runBulkStudentImport(
  studentsService: Pick<StudentsService, 'bulkImport'>,
  dto: BulkImportStudentsDto,
  req: AuthenticatedRequest,
) {
  return studentsService.bulkImport(
    dto.students,
    requireTenantId(req.user?.tenant_id),
    requireActorId(req.user?.sub),
  );
}
