import { ApiProperty } from '@nestjs/swagger';
import {
  IsIn,
  IsISO8601,
  IsNotEmpty,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';
import {
  TERTIARY_ATTENDANCE_CAPABILITIES,
  type TertiaryAttendanceCapability,
} from '../../common/capabilities/tertiary-attendance-decisions.capabilities';
import { TertiaryPageMetaDto } from './tertiary-attendance-decisions.dto';

export class TertiaryGrantCapabilityDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Another person of this school' })
  @IsUUID()
  user_id!: string;

  @ApiProperty({ enum: TERTIARY_ATTENDANCE_CAPABILITIES })
  @IsIn(TERTIARY_ATTENDANCE_CAPABILITIES)
  capability!: TertiaryAttendanceCapability;

  @ApiProperty({
    format: 'date-time',
    description:
      'End of the window (with offset), judged by the database clock',
  })
  @IsISO8601({ strict: true })
  @Matches(/(Z|[+-]\d{2}:\d{2})$/)
  expires_at!: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @Matches(/\S/)
  @MaxLength(500)
  reason!: string;
}

export class TertiaryRevokeCapabilityDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @Matches(/\S/)
  @MaxLength(500)
  reason!: string;
}

export class TertiaryCapabilityGrantViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) user_id!: string;
  @ApiProperty() capability!: string;
  @ApiProperty({ format: 'uuid' }) granted_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) granted_at!: Date;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  expires_at!: Date | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  revoked_at!: Date | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  revoked_by!: string | null;
}

export class TertiaryCapabilityGrantPageDto {
  @ApiProperty({ type: [TertiaryCapabilityGrantViewDto] })
  data!: TertiaryCapabilityGrantViewDto[];
  @ApiProperty({ type: TertiaryPageMetaDto }) meta!: TertiaryPageMetaDto;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}
