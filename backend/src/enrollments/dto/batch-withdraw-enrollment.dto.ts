import {
  IsArray,
  IsString,
  IsUUID,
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
  @IsUUID('4', { each: true })
  enrollmentIds!: string[];

  @ApiProperty({ description: 'Reason for withdrawal' })
  @IsString()
  reason!: string;
}
