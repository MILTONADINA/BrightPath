import { ApiProperty } from '@nestjs/swagger';
import {
  IsDefined,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';

/**
 * Reparent one leaf school under a group of the caller's tenant (FR-015).
 * `expected_parent_organization_id` is the compare-and-set base: the move is
 * refused unless the leaf still sits under that parent (null for a root).
 */
export class MoveOrgSchoolDto {
  @ApiProperty({
    format: 'uuid',
    description:
      'Group organization of the same tenant to move the school under',
  })
  @IsUUID()
  destination_organization_id!: string;

  @ApiProperty({
    format: 'uuid',
    nullable: true,
    description: 'Current parent organization id (compare-and-set base)',
  })
  @IsDefined()
  @ValidateIf(
    (dto: MoveOrgSchoolDto) => dto.expected_parent_organization_id !== null,
  )
  @IsUUID()
  expected_parent_organization_id!: string | null;

  @ApiProperty({
    minLength: 16,
    maxLength: 200,
    description: 'Client-generated idempotency intent for this move',
  })
  @IsString()
  @MinLength(16)
  @MaxLength(200)
  intent_id!: string;
}
