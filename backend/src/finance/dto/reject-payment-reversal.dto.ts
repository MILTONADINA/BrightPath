import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches, MaxLength } from 'class-validator';

export class RejectPaymentReversalDto {
  @ApiProperty({
    description: 'Why the reversal request is rejected',
    example: 'Payment was recorded against the correct learner',
    maxLength: 500,
  })
  @IsString()
  @Matches(/\S/, { message: 'Rejection note is required' })
  @MaxLength(500, { message: 'Note cannot exceed 500 characters' })
  note!: string;
}
