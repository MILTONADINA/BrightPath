import { PartialType, OmitType } from '@nestjs/swagger';
import { CreateGuardianDto } from './create-guardian.dto';

// `tenant_id` and `user_id` are server-controlled and MUST NOT be re-assignable
// via PATCH (mass-assignment / cross-tenant IDOR). `tenant_id` is always derived
// from the JWT; `user_id` (which drives parent-child access via ParentChildGuard)
// is fixed at create-time. Omitting them here keeps them out of the update body.
export class UpdateGuardianDto extends PartialType(
  OmitType(CreateGuardianDto, ['tenant_id', 'user_id'] as const),
) {}
