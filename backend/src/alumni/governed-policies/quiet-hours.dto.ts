import { ApiProperty } from '@nestjs/swagger';
import {
  IsISO8601,
  IsInt,
  IsNotEmpty,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import {
  PolicyDecisionDto,
  PolicyEvidenceDto,
  PolicyListQueryDto,
} from './governed-policy.dto';

export class QuietHoursDraftDto extends PolicyEvidenceDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organizationId!: string;

  @ApiProperty({ description: 'IANA timezone' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  timezone!: string;

  @ApiProperty({ minimum: 0, maximum: 1439 })
  @IsInt()
  @Min(0)
  @Max(1439)
  startMinute!: number;

  @ApiProperty({ minimum: 0, maximum: 1439 })
  @IsInt()
  @Min(0)
  @Max(1439)
  endMinute!: number;

  @ApiProperty({ format: 'date-time' })
  @IsISO8601()
  effectiveFrom!: string;

  @ApiProperty({
    format: 'date-time',
    nullable: true,
    type: String,
    description: 'When the policy ends; null for no end',
  })
  @ValidateIf((_, value) => value !== null)
  @IsISO8601()
  effectiveUntil!: string | null;
}

export class QuietHoursPublishDto extends PolicyDecisionDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organizationId!: string;
}

export class QuietHoursSchoolQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organizationId!: string;
}

export class QuietHoursListQueryDto extends PolicyListQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organizationId!: string;
}

/** The quiet-hours policy in force. */
export class QuietHoursCurrentView {
  @ApiProperty({ format: 'uuid' }) policyId!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ format: 'uuid' }) receiptId!: string;
  @ApiProperty() timezone!: string;
  @ApiProperty() startMinute!: number;
  @ApiProperty() endMinute!: number;
  @ApiProperty({ format: 'date-time' }) effectiveFrom!: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  effectiveUntil!: string | null;
}
