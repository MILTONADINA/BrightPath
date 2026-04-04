import { IsString, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class ReconcileWithReceiptDto {
  @ApiProperty({ description: 'Receipt number to reconcile against' })
  @IsString()
  @IsNotEmpty()
  receiptNumber!: string;
}
