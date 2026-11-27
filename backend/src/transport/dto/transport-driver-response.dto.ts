import { ApiProperty } from '@nestjs/swagger';

/** The driver row a create returns. `national_id` is PII; only ADMIN/PRINCIPAL reach it. */
export class TransportDriverRowDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  staff_id!: string | null;
  @ApiProperty() first_name!: string;
  @ApiProperty() last_name!: string;
  @ApiProperty() phone!: string;
  @ApiProperty({ type: String, nullable: true }) national_id!: string | null;
  @ApiProperty() license_number!: string;
  @ApiProperty({ type: String, format: 'date-time' }) license_expiry!: string;
  @ApiProperty({ type: String, nullable: true }) license_class!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  date_of_birth!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  hire_date!: string | null;
  @ApiProperty({ type: String, nullable: true })
  emergency_contact_name!: string | null;
  @ApiProperty({ type: String, nullable: true })
  emergency_contact_phone!: string | null;
  @ApiProperty({ type: String, nullable: true }) status!: string | null;
  @ApiProperty({ type: String, nullable: true }) notes!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
  @ApiProperty({ type: String, format: 'date-time' }) updated_at!: string;
}
