import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** GET /internal/jobs/schedule-tick (feature 95). */
export class JobScheduleTickResultDto {
  @ApiProperty() policies!: number;
  @ApiProperty() runs!: number;
  @ApiProperty() skipped!: number;
  @ApiProperty() duplicates!: number;
}

/** GET /internal/jobs/retention-purge (FR-012): rows purged per queue. */
export class JobRetentionPurgeResultDto {
  @ApiProperty({
    type: 'object',
    additionalProperties: { type: 'number' },
    description: 'Purged row count keyed by queue name',
  })
  purged!: Record<string, number>;
  @ApiProperty({ type: [String], description: 'Queues refused (no period)' })
  refused!: string[];
  @ApiProperty() fenced!: boolean;
}

/** GET /internal/jobs/effect-reconcile (FR-005). */
export class JobEffectReconcileResultDto {
  @ApiProperty() examined!: number;
  @ApiProperty() applied!: number;
  @ApiProperty() retried!: number;
  @ApiProperty() failed!: number;
  @ApiProperty() manual!: number;
}

/** Retention step of a webhook drain; `purged: false` carries only the reason. */
export class WebhookCronRetentionResultDto {
  @ApiProperty() purged!: boolean;
  @ApiPropertyOptional({ enum: ['no_retention_policy', 'not_admitted'] })
  reason?: string;
  @ApiPropertyOptional() policy_version?: number;
  @ApiPropertyOptional() deliveries?: number;
  @ApiPropertyOptional() payloads_nulled?: number;
  @ApiPropertyOptional() events_deleted?: number;
}

/**
 * GET /internal/webhooks/drain (feature 76 FR-006). Not admitted: reason
 * not_admitted, zero counts and a null retention; admitted: the drain counts.
 */
export class WebhookCronDrainResultDto {
  @ApiProperty() admitted!: boolean;
  @ApiPropertyOptional({ enum: ['not_admitted'] }) reason?: string;
  @ApiProperty() attempted!: number;
  @ApiProperty() batches!: number;
  @ApiPropertyOptional() budget_exhausted?: boolean;
  @ApiProperty({ type: WebhookCronRetentionResultDto, nullable: true })
  retention!: WebhookCronRetentionResultDto | null;
}
