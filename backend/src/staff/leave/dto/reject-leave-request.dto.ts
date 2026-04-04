import { IsString, IsNotEmpty, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class RejectLeaveRequestDto {
  @ApiProperty({ description: 'Reason for rejecting the leave request' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}
