import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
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

const KINDS = ['incident_evidence', 'visitor_entry', 'round_observation'];

/** J131. The period comes from the school's legal matrix; it has no default. */
export class SecurityRetentionPolicyDraftDto extends NamedLifecycleIntentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  organization_id!: string;

  @ApiProperty({ enum: KINDS })
  @IsIn(KINDS)
  record_kind!: string;

  @ApiProperty({ maxLength: 60 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  retention_class!: string;

  @ApiProperty({ minimum: 1, maximum: 36500 })
  @IsInt()
  @Min(1)
  @Max(36500)
  period_days!: number;
}

export class SecurityRetentionPolicyViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty() version!: number;

  @ApiProperty() record_kind!: string;
  @ApiProperty() retention_class!: string;
  @ApiProperty() period_days!: number;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  published_by!: string | null;

  @ApiProperty({ format: 'date-time' }) created_at!: string;

  @ApiPropertyOptional({ description: 'Present on list reads' })
  ended?: boolean;
}

export class SecurityRetentionPolicyDraftViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty() base_version!: number;

  @ApiProperty() record_kind!: string;
  @ApiProperty() retention_class!: string;
  @ApiProperty() period_days!: number;
  @ApiProperty({ format: 'uuid' }) drafted_by!: string;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
}

export class SecurityRetentionPolicyPageDto {
  @ApiProperty({ type: [SecurityRetentionPolicyViewDto] }) data!: SecurityRetentionPolicyViewDto[];

  @ApiProperty({ type: NamedLifecyclePageMetaDto })
  meta!: NamedLifecyclePageMetaDto;
}

export class SecurityRetentionPolicyDraftPageDto {
  @ApiProperty({ type: [SecurityRetentionPolicyDraftViewDto] }) data!: SecurityRetentionPolicyDraftViewDto[];

  @ApiProperty({ type: NamedLifecyclePageMetaDto })
  meta!: NamedLifecyclePageMetaDto;
}
