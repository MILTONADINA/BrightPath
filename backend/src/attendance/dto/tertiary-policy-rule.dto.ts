import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsISO8601,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';
import { TERTIARY_RULE_KINDS } from '../tertiary-policy-rules.helper';
import type { TertiaryRuleKind } from '../tertiary-policy-rules.helper';
import {
  TertiaryAttendanceDecisionPageQueryDto,
  TertiaryPageMetaDto,
} from './tertiary-attendance-decisions.dto';
import { IsRuleValues } from './tertiary-rule-values.validator';

const WITH_OFFSET = /(Z|[+-]\d{2}:\d{2})$/;

export class TertiaryDraftRuleDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: TERTIARY_RULE_KINDS })
  @IsIn(TERTIARY_RULE_KINDS)
  kind!: TertiaryRuleKind;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(200)
  scope_ref?: string;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'The institution values, read by the parser of the kind',
  })
  @IsObject()
  @IsRuleValues()
  rule!: Record<string, unknown>;
}

export class TertiaryPublishRuleDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @Matches(/\S/)
  @MaxLength(500)
  reason!: string;

  @ApiPropertyOptional({
    format: 'date-time',
    description: 'Start of the window; defaults to the database clock',
  })
  @IsOptional()
  @IsISO8601({ strict: true })
  @Matches(WITH_OFFSET)
  effective_from?: string;
}

export class TertiaryRuleQueryDto extends TertiaryAttendanceDecisionPageQueryDto {
  @ApiPropertyOptional({ enum: TERTIARY_RULE_KINDS })
  @IsOptional()
  @IsIn(TERTIARY_RULE_KINDS)
  kind?: TertiaryRuleKind;
}

export class TertiaryRuleViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() kind!: string;
  @ApiProperty({ type: String, nullable: true }) scope_ref!: string | null;
  @ApiProperty() version_no!: number;
  @ApiProperty() status!: string;
  @ApiProperty({ type: 'object', additionalProperties: true })
  rule!: unknown;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  drafted_by!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  approved_by!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  effective_from!: Date | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  effective_to!: Date | null;
}

export class TertiaryRulePageDto {
  @ApiProperty({ type: [TertiaryRuleViewDto] }) data!: TertiaryRuleViewDto[];
  @ApiProperty({ type: TertiaryPageMetaDto }) meta!: TertiaryPageMetaDto;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}
