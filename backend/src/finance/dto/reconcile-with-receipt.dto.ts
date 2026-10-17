import { IsString, IsNotEmpty, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class ReconcileWithReceiptDto {
  @ApiProperty({
    description: 'Receipt number to reconcile against',
    maxLength: 100,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  receiptNumber!: string;
}
