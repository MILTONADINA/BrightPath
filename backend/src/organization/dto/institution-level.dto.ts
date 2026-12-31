import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsUUID } from 'class-validator';
import {
  INSTITUTION_LEVELS,
  type InstitutionLevel,
} from '../../common/institution-levels';

/** Feature 30 FR-096: set the institution level of one school leaf. */
export class SetInstitutionLevelDto {
  @ApiProperty({ format: 'uuid', description: 'Leaf school organization id' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ enum: INSTITUTION_LEVELS })
  @IsIn(INSTITUTION_LEVELS)
  institution_level!: InstitutionLevel;
}

export class InstitutionLevelResponseDto {
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ enum: INSTITUTION_LEVELS }) institution_level!: string;
}
