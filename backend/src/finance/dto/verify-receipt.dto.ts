import { IsString, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class VerifyReceiptDto {
  @ApiProperty({
    description: 'Receipt number to verify for uniqueness',
    maxLength: 100,
  })
  @IsString()
  @MaxLength(100)
  receipt_number!: string;
}
