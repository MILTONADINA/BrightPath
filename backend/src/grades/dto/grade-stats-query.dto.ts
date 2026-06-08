import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

/**
 * Query params for `/grades/stats`. `termId` is required and must be a UUID;
 * the tenant is resolved server-side from the JWT.
 */
export class GradeStatsQueryDto {
  @ApiProperty({
    description: 'Term to compute per-assessment grade-entry counts for',
    format: 'uuid',
  })
  @IsUUID()
  termId!: string;
}
