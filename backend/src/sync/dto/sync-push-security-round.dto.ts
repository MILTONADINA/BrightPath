import {
  IsUUID,
  IsString,
  IsOptional,
  IsIn,
  IsISO8601,
  Matches,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Field-whitelisted sync-push payload for `security_rounds`. tenant_id and
 * officer_id are ALWAYS derived server-side (never trusted from the client).
 * Validated with forbidNonWhitelisted in SyncUpsertService.
 */
export class SyncPushSecurityRoundDto {
  @ApiProperty({ format: 'uuid', description: 'Client-generated round UUID' })
  @IsUUID()
  id!: string;

  @ApiProperty({ maxLength: 255 })
  @IsString()
  @MaxLength(255)
  checkpoint!: string;

  @ApiPropertyOptional({
    description:
      'When the checkpoint was actually patrolled (ISO8601), captured ' +
      'on-device. Without it an offline round replays with round_time = ' +
      'now() at SYNC time, mis-ordering rounds/today and the activity log.',
  })
  @IsOptional()
  @IsISO8601({ strict: true, strictSeparator: true })
  @Matches(/(Z|[+-]\d{2}:\d{2})$/, {
    message: 'round_time must carry an explicit UTC offset',
  })
  round_time?: string;

  @ApiPropertyOptional({ enum: ['clear', 'issue'] })
  @IsOptional()
  @IsIn(['clear', 'issue'])
  status?: string;

  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;

  @ApiPropertyOptional({
    description: "Client's last-known server updated_at (ISO8601)",
  })
  @IsOptional()
  @IsISO8601()
  _base_updated_at?: string;
}
