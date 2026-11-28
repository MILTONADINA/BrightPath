import { ApiProperty } from '@nestjs/swagger';

/**
 * FR-006 / US-59.3 inspected completion and completion-correction responses
 * (INV-CONTRACT-023): the whole stored `maintenance_completions` row, the same
 * on the first write and on a replay. Decimal columns serialise as exact
 * decimal strings; @db.Date and timestamptz columns as ISO-8601 date-time.
 */

/** One part in `findings_detail.parts` (findingsDetailJson). */
export class MaintenanceCompletionPartRowDto {
  @ApiProperty({ type: String }) part!: string;
  @ApiProperty({ type: String, nullable: true }) part_ref!: string | null;
  @ApiProperty({ type: String, description: 'Exact decimal string' })
  quantity!: string;
  @ApiProperty({ type: String }) unit!: string;
}

/** One reading in `findings_detail.meter_readings` (findingsDetailJson). */
export class MaintenanceCompletionMeterRowDto {
  @ApiProperty({ type: String }) meter!: string;
  @ApiProperty({ type: String, description: 'Exact decimal string' })
  value!: string;
  @ApiProperty({ type: String }) unit!: string;
}

/** The `findings_detail` jsonb object. */
export class MaintenanceCompletionFindingsDetailDto {
  @ApiProperty({ type: [MaintenanceCompletionPartRowDto] })
  parts!: MaintenanceCompletionPartRowDto[];
  @ApiProperty({ type: [MaintenanceCompletionMeterRowDto] })
  meter_readings!: MaintenanceCompletionMeterRowDto[];
}

/** `maintenance_completions` row (completeWorkOrderAtomic, correctCompletionAtomic). */
export class MaintenanceCompletionRowDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  maintenance_request_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String }) intent_digest!: string;
  @ApiProperty({ type: 'integer' }) work_order_version!: number;
  @ApiProperty({ type: String, format: 'uuid' }) performer_ref!: string;
  @ApiProperty({ type: String, format: 'date-time' }) performed_at!: string;
  @ApiProperty({ type: String, nullable: true }) findings!: string | null;
  @ApiProperty({
    type: String,
    description: 'Exact decimal serialised as a JSON string',
  })
  cost_amount!: string;
  @ApiProperty({ type: String }) cost_currency!: string;
  @ApiProperty({ type: String }) finance_ref!: string;
  @ApiProperty({ type: String }) inspection_ref!: string;
  @ApiProperty({ type: String }) next_due_rule!: string;
  @ApiProperty({ type: String, format: 'uuid' }) accepted_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) accepted_at!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  supersedes_completion_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid' }) created_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  asset_id!: string | null;
  @ApiProperty({
    type: String,
    format: 'date-time',
    description: 'Calendar date (UTC midnight)',
    nullable: true,
  })
  performed_local_date!: string | null;
  @ApiProperty({ type: String, nullable: true })
  performed_local_time!: string | null;
  @ApiProperty({ type: String, nullable: true })
  performed_timezone!: string | null;
  @ApiProperty({
    type: MaintenanceCompletionFindingsDetailDto,
    nullable: true,
    description: 'jsonb (findingsDetailJson); null when none was recorded',
  })
  findings_detail!: MaintenanceCompletionFindingsDetailDto | null;
}
