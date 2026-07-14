import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

/**
 * Body for POST /reports/report-card.
 *
 * The portal's parent-fees client posts { studentId, termId } and expects a
 * `{ url }` pointing at the streaming report-card resource. Both are required
 * UUIDs — the resolved URL is meaningless without them.
 */
export class GenerateReportCardDto {
  @ApiProperty({ format: 'uuid', description: 'Student to generate for' })
  @IsUUID()
  studentId!: string;

  @ApiProperty({ format: 'uuid', description: 'Term the report card covers' })
  @IsUUID()
  termId!: string;
}
