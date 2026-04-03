import { IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class WithdrawEnrollmentDto {
  @ApiProperty({ description: 'Reason for withdrawal' })
  @IsString()
  reason!: string;
}
