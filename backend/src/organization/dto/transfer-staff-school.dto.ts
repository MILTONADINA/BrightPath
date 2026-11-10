import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

/**
 * Move one staff member to a sibling leaf school of the caller tenant (FR-017).
 * `expected_organization_id` is the compare-and-set base: the transfer is
 * refused unless the staff member still sits in that school.
 */
export class TransferStaffSchoolDto {
  @ApiProperty({ format: 'uuid', description: 'Staff member to transfer' })
  @IsUUID()
  staff_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Sibling school (leaf organization) of the same tenant',
  })
  @IsUUID()
  destination_organization_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Current school of the staff member (compare-and-set base)',
  })
  @IsUUID()
  expected_organization_id!: string;

  @ApiProperty({
    minLength: 16,
    maxLength: 200,
    description: 'Client-generated idempotency intent for this transfer',
  })
  @IsString()
  @MinLength(16)
  @MaxLength(200)
  intent_id!: string;
}
