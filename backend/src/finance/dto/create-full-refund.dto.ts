import { ApiProperty } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

/** A full-refund request whose amount is derived under the payment lock. */
export class CreateFullRefundDto {
  @ApiProperty({
    description: 'UUID of the payment to refund in full',
    example: 'b1c2d3e4-f5a6-7890-abcd-ef1234567890',
  })
  @IsNotEmpty()
  @IsUUID()
  payment_id!: string;

  @ApiProperty({
    description: 'Reason for the refund',
    example: 'Student withdrew from the program',
    minLength: 5,
    maxLength: 500,
  })
  @IsNotEmpty()
  @IsString()
  @MinLength(5, { message: 'Reason must be at least 5 characters' })
  @MaxLength(500, { message: 'Reason cannot exceed 500 characters' })
  reason!: string;
}
