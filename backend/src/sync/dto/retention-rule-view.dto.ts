import { ApiProperty } from '@nestjs/swagger';
import type { RuleRow } from '../retention-rule.helper';

/** Only reviewed rule fields, never the intent digest or internal scope. */
export class RetentionRuleViewDto implements RuleRow {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ enum: ['draft', 'live', 'ended'] }) state!: string;
  @ApiProperty() period_days!: number;
  @ApiProperty() lawful_basis!: string;
  @ApiProperty() basis_reason!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  drafted_by!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  approved_by!: string | null;
  @ApiProperty({ type: Date, nullable: true }) approved_at!: Date | null;
  @ApiProperty({ type: Date, nullable: true }) valid_from!: Date | null;
  @ApiProperty({ type: Date, nullable: true }) valid_to!: Date | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  terminated_by!: string | null;
  @ApiProperty({ type: String, nullable: true })
  terminate_reason!: string | null;
}

export class RetentionRuleStateDto {
  @ApiProperty({ type: RetentionRuleViewDto, nullable: true })
  live!: RetentionRuleViewDto | null;
  @ApiProperty({ type: [RetentionRuleViewDto], maxItems: 100 })
  versions!: RetentionRuleViewDto[];
}
