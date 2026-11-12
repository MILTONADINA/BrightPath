import {
  ApiProperty,
  ApiPropertyOptional,
  IntersectionType,
} from '@nestjs/swagger';
import { IsObject, IsOptional, IsUUID } from 'class-validator';
import { SyncPushRecordDto } from './sync-push-record.dto';

/**
 * BPB-API-REPLAY FR-001 (feature 56) — the replay envelope of a declared sync
 * push. `intent_id` is client-minted (decision O-56-3) and, with the
 * Idempotency-Key header, binds the request to one durable intent. The dispatch
 * interceptor reads both before any write; this DTO only keeps the global
 * whitelist from rejecting them and publishes them in OpenAPI.
 */
export class ApiReplaySyncIntentEnvelopeDto {
  @ApiProperty({
    format: 'uuid',
    description:
      'Client-minted intent identity; the same intent is replayed, never re-executed',
  })
  @IsUUID()
  intent_id!: string;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: { oneOf: [{ type: 'string' }, { type: 'number' }] },
    nullable: true,
    description:
      'Authoritative base or dependency versions the client observed, by name',
  })
  @IsOptional()
  @IsObject()
  base_versions?: Record<string, string | number> | null;
}

/** Runtime body boundary of the declared POST /sync/:table route. */
export class ApiReplaySyncPushRecordDto extends IntersectionType(
  SyncPushRecordDto,
  ApiReplaySyncIntentEnvelopeDto,
) {}
