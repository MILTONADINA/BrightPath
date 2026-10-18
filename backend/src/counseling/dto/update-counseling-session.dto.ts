import { OmitType, PartialType } from '@nestjs/swagger';
import { CounselingCreateSessionDto } from './create-counseling-session.dto';

/**
 * Patch editable session details. Lifecycle status is intentionally absent:
 * complete/cancel use their compare-and-set action routes.
 * The qualified class name keeps Swagger from publishing the disciplinary
 * module's narrower patch fields for this route.
 */
export class CounselingUpdateSessionDto extends PartialType(
  OmitType(CounselingCreateSessionDto, ['status'] as const),
) {}
