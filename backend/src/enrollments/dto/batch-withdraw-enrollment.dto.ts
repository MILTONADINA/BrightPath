import { IsArray, IsString, IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class BatchWithdrawEnrollmentDto {
  @ApiProperty({
    description: 'List of enrollment IDs to withdraw',
    type: [String],
    format: 'uuid',
  })
  @IsArray()
  @IsUUID('4', { each: true })
  enrollmentIds!: string[];

  @ApiProperty({ description: 'Reason for withdrawal' })
  @IsString()
  reason!: string;
}
