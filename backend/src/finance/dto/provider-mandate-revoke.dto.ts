import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

/**
 * Feature 75 `POST /finance/mandates/:id/revoke` body. The mandate is named by
 * the path; the body carries only the durable revocation intent id. No other
 * field is accepted: tenant, school and actor come from the verified session
 * and the scoped mandate record, never from the client.
 */
export class ProviderMandateRevokeDto {
  @ApiProperty({
    format: 'uuid',
    description:
      'Durable revocation intent id (idempotency identity of this revoke request)',
  })
  @IsUUID()
  intent_id!: string;
}
