import { PartialType } from '@nestjs/swagger';
import { CreateCounselingSessionDto } from './create-counseling-session.dto';

/**
 * Patch a counseling session. All fields optional. The portal's status toggle
 * patches `{ status }`; tenant scoping is enforced server-side so a session can
 * never move across tenants.
 */
export class UpdateCounselingSessionDto extends PartialType(
  CreateCounselingSessionDto,
) {}
