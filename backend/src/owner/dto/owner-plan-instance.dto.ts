import { ApiProperty } from '@nestjs/swagger';

export class OwnerPlanTenantDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ example: 'KES' })
  currency!: string;
}

export class OwnerPlanDefinitionSummaryDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({
    description: 'Exact decimal monthly price, serialized as a string',
    example: '125.50',
  })
  monthly_price!: string;

  @ApiProperty({
    description: 'Exact decimal yearly price, serialized as a string',
    example: '1250.00',
  })
  yearly_price!: string;
}

export class OwnerPlanInstanceDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  tenant_id!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  plan_definition_id!: string | null;

  @ApiProperty({ type: String, nullable: true })
  status!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  started_at!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  expires_at!: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'monthly' })
  billing_cycle!: string | null;

  @ApiProperty({ type: String, format: 'date', nullable: true })
  next_billing_date!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  created_at!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  updated_at!: string | null;

  @ApiProperty({ type: OwnerPlanTenantDto, nullable: true })
  tenant!: OwnerPlanTenantDto | null;

  @ApiProperty({ type: OwnerPlanDefinitionSummaryDto, nullable: true })
  plan_definition!: OwnerPlanDefinitionSummaryDto | null;
}
