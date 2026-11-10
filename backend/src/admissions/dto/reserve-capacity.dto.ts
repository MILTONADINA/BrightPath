import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, IsUUID, MaxLength } from 'class-validator';

/**
 * BP-ADMISSION-CAPACITY-RESERVE-001 body. `programme_id` and `period_id` select
 * the published capacity version the reservation is made under; they grant
 * nothing, and the school is still derived from the caller's own authority.
 */
export class ReserveCapacityDto {
  @ApiProperty({
    maxLength: 120,
    description: 'Client-generated stable intent identifier for replay',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  intent_id!: string;

  @ApiProperty({ format: 'uuid', description: 'School leaf organization id' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Programme the place is in' })
  @IsUUID()
  programme_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Admission period of the place' })
  @IsUUID()
  period_id!: string;
}
