import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { WelfareStatus } from './create-welfare-record.dto';

/**
 * Update a welfare case. The portal's board patches `{ status }` (Resolve /
 * Re-open). `resolved_by` is the optional free-text label of who closed it;
 * the service stamps `resolved_at` automatically when status becomes resolved.
 */
export class UpdateWelfareRecordDto {
  @ApiProperty({ description: 'New case status', enum: WelfareStatus })
  @IsEnum(WelfareStatus)
  status!: WelfareStatus;

  @ApiPropertyOptional({
    description: 'Free-text label of who resolved the case.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  resolved_by?: string;
}
