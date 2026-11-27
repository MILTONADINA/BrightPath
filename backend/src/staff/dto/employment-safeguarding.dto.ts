import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  SAFEGUARDING_URGENCIES,
  type SafeguardingUrgency,
} from '../employment-safeguarding.rules';

/**
 * File a safeguarding report (feature-16 FR-016). It is not a complaint: the body has
 * no complaint category, subject, sanction or external-contact field.
 */
export class EmploymentSafeguardingReportDto {
  @ApiProperty({
    description: 'Client-generated intent id; a replay returns the same report',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description:
      'Short summary for the safeguarding lead; no third-party identifiers beyond need',
    minLength: 1,
    maxLength: 280,
  })
  @IsString()
  @Length(1, 280)
  summary_short!: string;

  @ApiProperty({ enum: SAFEGUARDING_URGENCIES })
  @IsIn(SAFEGUARDING_URGENCIES)
  urgency!: SafeguardingUrgency;
}

/**
 * Record the human escalation of a report and, optionally, the lawful evidence
 * custody (both custody fields or neither). Recording it contacts nobody.
 */
export class EmploymentSafeguardingEscalationDto {
  @ApiProperty({
    description:
      'Client-generated intent id; a replay returns the same escalation',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'Reference to the human escalation route taken',
    maxLength: 200,
  })
  @IsString()
  @Length(1, 200)
  route_ref!: string;

  @ApiProperty({
    description: 'Reference to the recorded escalation reason',
    maxLength: 200,
  })
  @IsString()
  @Length(1, 200)
  reason_ref!: string;

  @ApiPropertyOptional({
    description: 'Reference to the lawful evidence custody record',
    maxLength: 200,
  })
  @IsOptional()
  @IsString()
  @Length(1, 200)
  evidence_custody_ref?: string;

  @ApiPropertyOptional({ description: 'User who holds evidence custody' })
  @IsOptional()
  @IsUUID()
  evidence_custodian_user_id?: string;
}

/** Reporter list query: keyset page, default 25, at most 100. */
export class EmploymentSafeguardingMineQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ description: 'Opaque cursor from meta.nextCursor' })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  cursor?: string;
}

export class EmploymentSafeguardingEffectDto {
  @ApiProperty({ enum: [false] }) externalAuthorityContacted!: false;
  @ApiProperty({ enum: [false] }) providerCalled!: false;
  @ApiProperty({ enum: [false] }) complaintCreated!: false;
}

/** The reporter's projection: status only. */
export class EmploymentSafeguardingStatusDto {
  @ApiProperty() id!: string;
  @ApiProperty({ enum: ['received', 'escalated'] }) status!: string;
}

export class EmploymentSafeguardingReportResultDto {
  @ApiProperty({ type: EmploymentSafeguardingStatusDto })
  report!: EmploymentSafeguardingStatusDto;
  @ApiProperty({ type: EmploymentSafeguardingEffectDto })
  effect!: EmploymentSafeguardingEffectDto;
}

class EmploymentSafeguardingPageMetaDto {
  @ApiProperty() total!: number;
  @ApiProperty() limit!: number;
  @ApiProperty() hasMore!: boolean;
  @ApiProperty({ nullable: true, type: String }) nextCursor!: string | null;
}

export class EmploymentSafeguardingMinePageDto {
  @ApiProperty({ type: [EmploymentSafeguardingStatusDto] })
  data!: EmploymentSafeguardingStatusDto[];
  @ApiProperty({ type: EmploymentSafeguardingPageMetaDto })
  meta!: EmploymentSafeguardingPageMetaDto;
}

export class EmploymentSafeguardingEscalationRecordDto {
  @ApiProperty() id!: string;
  @ApiProperty() report_id!: string;
  @ApiProperty() route_ref!: string;
  @ApiProperty() escalated_by!: string;
  @ApiProperty({ nullable: true, type: String }) evidence_custody_ref!:
    string | null;
  @ApiProperty({ nullable: true, type: String }) evidence_custodian_user_id!:
    string | null;
}

export class EmploymentSafeguardingEscalationResultDto {
  @ApiProperty({ type: EmploymentSafeguardingEscalationRecordDto })
  escalation!: EmploymentSafeguardingEscalationRecordDto;
  @ApiProperty({ type: EmploymentSafeguardingEffectDto })
  effect!: EmploymentSafeguardingEffectDto;
}
