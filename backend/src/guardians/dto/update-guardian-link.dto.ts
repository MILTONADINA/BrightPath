import { OmitType, PartialType } from '@nestjs/swagger';
import { LinkGuardianToStudentDto } from './link-guardian.dto';

/**
 * DTO for PATCH /guardians/link/:linkId.
 *
 * A real class (not a `Partial<LinkGuardianToStudentDto>` TS type) so the
 * global ValidationPipe actually runs — relationship/custody enums, boolean
 * flags and notes are validated, and `forbidNonWhitelisted` strips/rejects
 * any unknown property spread into the Prisma update.
 *
 * Identity fields (`tenant_id`, `student_id`, `guardian_id`) are omitted so a
 * link cannot be re-pointed to another student/guardian or another tenant via
 * mass-assignment — the link row is already resolved tenant-scoped by id.
 */
export class UpdateGuardianLinkDto extends PartialType(
  OmitType(LinkGuardianToStudentDto, [
    'tenant_id',
    'student_id',
    'guardian_id',
  ] as const),
) {}
