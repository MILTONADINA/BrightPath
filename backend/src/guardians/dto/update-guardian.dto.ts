import { PartialType, OmitType } from '@nestjs/swagger';
import { CreateGuardianDto } from './create-guardian.dto';

// `tenant_id` is server-controlled and MUST NOT be re-assignable via PATCH.
// Identity binding is absent from the generic create/update contract; it is
// performed only by a server-observed invitation/import flow.
export class UpdateGuardianDto extends PartialType(
  OmitType(CreateGuardianDto, ['tenant_id'] as const),
) {}
