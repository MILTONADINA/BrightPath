import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  NamedLifecycleIntentDto,
  NamedLifecyclePageMetaDto,
} from '../../approver-grants/named-lifecycle.dto';

const CHANNELS = ['EMAIL', 'PHONE', 'SMS', 'WHATSAPP'];

/** J121. Every value is entered by the school; none has a default. */
export class AdmissionsLeadPolicyDraftDto extends NamedLifecycleIntentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  organization_id!: string;

  @ApiProperty({ maxLength: 80 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  purpose!: string;

  @ApiProperty({ enum: CHANNELS, isArray: true })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @ArrayMaxSize(4)
  @IsIn(CHANNELS, { each: true })
  allowed_channels!: string[];

  @ApiProperty({ maxLength: 60 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  notice_version!: string;

  @ApiProperty({ maxLength: 120 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  lawful_basis_ref!: string;

  @ApiProperty({ minimum: 1, maximum: 36500 })
  @IsInt()
  @Min(1)
  @Max(36500)
  retention_days!: number;

  @ApiProperty({ minimum: 1, maximum: 100000 })
  @IsInt()
  @Min(1)
  @Max(100000)
  max_pending_leads!: number;
}

export class AdmissionsLeadPolicyViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty() version!: number;

  @ApiProperty() purpose!: string;
  @ApiProperty({ type: [String] }) allowed_channels!: string[];
  @ApiProperty() notice_version!: string;
  @ApiProperty() lawful_basis_ref!: string;
  @ApiProperty() retention_days!: number;
  @ApiProperty() max_pending_leads!: number;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  published_by!: string | null;

  @ApiProperty({ format: 'date-time' }) created_at!: string;

  @ApiPropertyOptional({ description: 'Present on list reads' })
  ended?: boolean;
}

export class AdmissionsLeadPolicyDraftViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty() base_version!: number;

  @ApiProperty() purpose!: string;
  @ApiProperty({ type: [String] }) allowed_channels!: string[];
  @ApiProperty() notice_version!: string;
  @ApiProperty() lawful_basis_ref!: string;
  @ApiProperty() retention_days!: number;
  @ApiProperty() max_pending_leads!: number;
  @ApiProperty({ format: 'uuid' }) drafted_by!: string;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
}

export class AdmissionsLeadPolicyPageDto {
  @ApiProperty({ type: [AdmissionsLeadPolicyViewDto] })
  data!: AdmissionsLeadPolicyViewDto[];

  @ApiProperty({ type: NamedLifecyclePageMetaDto })
  meta!: NamedLifecyclePageMetaDto;
}

export class AdmissionsLeadPolicyDraftPageDto {
  @ApiProperty({ type: [AdmissionsLeadPolicyDraftViewDto] })
  data!: AdmissionsLeadPolicyDraftViewDto[];

  @ApiProperty({ type: NamedLifecyclePageMetaDto })
  meta!: NamedLifecyclePageMetaDto;
}
