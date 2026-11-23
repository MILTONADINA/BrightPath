import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';
import { IdentityPayerItemRefusalDto } from '../learner-relationship-payer-items.helper';

/**
 * P3 step 5 (matrix row P-02): the payer's own delegated obligations
 * (FR-021, BP-PAYER-LINK-AC-001). The request names no parent, guardian,
 * student, tenant or school: all of them come from the verified principal.
 */
export class IdentityPayerObligationQueryDto {
  @ApiPropertyOptional({
    description: 'Opaque cursor from the previous page (last obligation id)',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

export class IdentityPayerObligationItemDto {
  @ApiProperty({ format: 'uuid' })
  invoice_id!: string;

  @ApiProperty()
  invoice_number!: string;

  @ApiProperty({ format: 'uuid' })
  learner_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Leaf school of the obligation' })
  organization_id!: string;

  @ApiProperty({ description: 'ISO 4217 code; never defaulted' })
  currency!: string;

  @ApiProperty({ description: 'Exact decimal string' })
  total_amount!: string;

  @ApiProperty({ nullable: true, type: String })
  amount_paid!: string | null;

  @ApiProperty({ nullable: true, type: String })
  balance!: string | null;

  @ApiProperty({ format: 'date-time' })
  due_date!: string;

  @ApiProperty()
  status!: string;
}

export class IdentityPayerObligationPageDto {
  @ApiProperty({ type: [IdentityPayerObligationItemDto] })
  items!: IdentityPayerObligationItemDto[];

  @ApiProperty({
    type: [IdentityPayerItemRefusalDto],
    description:
      'Delegated items that cannot be presented, each with a closed reason',
  })
  refusals!: IdentityPayerItemRefusalDto[];

  @ApiProperty({ nullable: true, type: String })
  next_cursor!: string | null;

  @ApiProperty({ description: 'True when no further page exists' })
  complete!: boolean;
}
