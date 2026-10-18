import { ReconcileDto } from '../../dto/work-and-leave.dto';
import { IsString, IsNotEmpty, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class RejectLeaveRequestDto extends ReconcileDto {
  @ApiProperty({
    description: 'Reason for rejecting the leave request',
    maxLength: 500,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}
