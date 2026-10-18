import { ApiProperty } from '@nestjs/swagger';

/** Authoritative money unit for the gateway lookup response. */
export class PaymentByReferenceResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() status!: string;
  @ApiProperty({ type: String, pattern: '^\\d+\\.\\d{2}$' }) amount!: string;
  @ApiProperty({ minLength: 3, maxLength: 3, example: 'KES' })
  currency!: string;
  @ApiProperty({ type: String, nullable: true })
  payment_reference!: string | null;
  @ApiProperty({ format: 'date-time' }) updated_at!: string;
}
