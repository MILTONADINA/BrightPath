import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches, MaxLength } from 'class-validator';

export class RequestPaymentReversalDto {
  @ApiProperty({
    description:
      'Why the payment is being reversed (mis-recorded payment, or a cheque or transfer returned by the bank)',
    example: 'Cheque 004512 returned unpaid by the bank',
    maxLength: 500,
  })
  @IsString()
  @Matches(/\S/, { message: 'Reason is required' })
  @MaxLength(500, { message: 'Reason cannot exceed 500 characters' })
  reason!: string;
}
