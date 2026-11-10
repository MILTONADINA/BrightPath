import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

/**
 * Body shape for the admissions routes. Validation runs only after the release
 * guard, so a disabled operation never reaches it; the shape is declared so the
 * contract is published and enforced once an operation is admitted.
 */
export class AdmissionsDisabledOperationDto {
  @ApiProperty({
    maxLength: 128,
    description: 'Client-generated stable intent identifier for replay',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  intent_id!: string;
}
