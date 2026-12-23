import { CanonicalUuid } from '../../common/validation/canonical-uuid';
import {
  IsArray,
  IsString,
  IsUUID,
  IsNotEmpty,
  MaxLength,
  ArrayNotEmpty,
  ArrayMaxSize,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class BatchWithdrawEnrollmentDto {
  @ApiProperty({
    description: 'List of enrollment IDs to withdraw',
    type: [String],
    format: 'uuid',
    maxItems: 100,
  })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(100)
  @CanonicalUuid()
  @IsUUID('4', { each: true })
  enrollmentIds!: string[];

  @ApiProperty({ description: 'Reason for withdrawal', maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}
