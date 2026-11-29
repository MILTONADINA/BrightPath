import { ApiProperty } from '@nestjs/swagger';

/**
 * Response shapes of the delivery-history and sandbox-record reads
 * (INV-CONTRACT-023). The per-controller `*.response-shape.spec.ts` proves the
 * property sets match what the services return.
 */

/**
 * One row mapped by `ProviderWebhookDeliveryService.history` from the
 * `webhook_deliveries` select: no payload, URL or secret. (The existing
 * `WebhookDeliveryHistoryRowDto` types `latency_ms` from a `number | null`
 * union, which Swagger emits as an object, so it is not reused.)
 */
export class WebhookDeliveryHistoryRowView {
  @ApiProperty({ type: String, format: 'uuid' }) delivery_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) event_id!: string;
  @ApiProperty({ type: String }) event_type!: string;
  @ApiProperty({ type: 'integer' }) attempt!: number;
  @ApiProperty({
    type: String,
    enum: ['PENDING', 'IN_FLIGHT', 'DELIVERED', 'FAILED', 'CANCELLED'],
  })
  status!: string;
  @ApiProperty({ type: String, nullable: true }) status_class!: string | null;
  @ApiProperty({ type: Boolean }) indeterminate!: boolean;
  @ApiProperty({ type: 'integer', nullable: true }) latency_ms!: number | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  next_attempt_at!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  signing_key_id!: string | null;
}

/** `ProviderWebhookDeliveryService.history`: mapped rows and the keyset cursor. */
export class WebhookDeliveryHistoryPageView {
  @ApiProperty({ type: [WebhookDeliveryHistoryRowView] })
  data!: WebhookDeliveryHistoryRowView[];
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
}

/**
 * `ProviderWebhookDeliveryService.replay`: the count of FAILED deliveries put
 * back to PENDING, also the result stored in the intent row for a replay.
 */
export class WebhookDeliveryReplayView {
  @ApiProperty({ type: 'integer' }) replayed!: number;
}

/** The `provider_sandbox_case_records` select of `ProviderSandboxRecorderService.list`. */
export class ProviderSandboxRecordView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) run_id!: string;
  @ApiProperty({ type: String }) case_id!: string;
  @ApiProperty({ type: String }) environment!: string;
  @ApiProperty({ type: String }) expected_outcome!: string;
  @ApiProperty({ type: String }) observed_outcome!: string;
  @ApiProperty({ type: String }) reason_class!: string;
  @ApiProperty({ type: Boolean }) matched!: boolean;
  @ApiProperty({ type: Boolean }) real_effect!: boolean;
  @ApiProperty({ type: String, format: 'date-time' }) recorded_at!: string;
}

/** `ProviderSandboxRecorderService.list`. */
export class ProviderSandboxRecordPageView {
  @ApiProperty({ type: [ProviderSandboxRecordView] })
  data!: ProviderSandboxRecordView[];
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
}
