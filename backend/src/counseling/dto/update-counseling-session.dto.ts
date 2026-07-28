import { PartialType } from '@nestjs/swagger';
import { CounselingCreateSessionDto } from './create-counseling-session.dto';

/**
 * Patch a counseling session. All fields optional. The portal's status toggle
 * patches `{ status }`; tenant scoping is enforced server-side so a session can
 * never move across tenants.
 * The qualified class name keeps Swagger from publishing the disciplinary
 * module's narrower patch fields for this route.
 */
export class CounselingUpdateSessionDto extends PartialType(
  CounselingCreateSessionDto,
) {}
