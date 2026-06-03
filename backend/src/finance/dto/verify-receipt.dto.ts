import { IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class VerifyReceiptDto {
  @ApiProperty({ description: 'Receipt number to verify for uniqueness' })
  @IsString()
  receipt_number!: string;
}
