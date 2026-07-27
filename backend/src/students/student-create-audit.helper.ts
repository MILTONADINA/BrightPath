import { AuditService } from '../audit/audit.service';
import { CreateStudentDto } from './dto/create-student.dto';

/**
 * Emit the create audit only after the Serializable transaction commits.
 *
 * Its callback may be replayed after a commit-time P2034; logging inside the
 * callback leaves a phantom row for the rolled-back student and then emits a
 * duplicate for the successful retry.
 */
export function auditCreatedStudent(
  auditService: AuditService,
  student: { id: string; admission_number: string },
  tenantId: string,
  userId: string,
  data: CreateStudentDto,
): void {
  auditService.log({
    tenantId,
    userId,
    action: 'CREATE',
    resourceType: 'Student',
    resourceId: student.id,
    changes: {
      firstName: data.first_name,
      lastName: data.last_name,
      admissionNumber: student.admission_number,
    },
  });
}
