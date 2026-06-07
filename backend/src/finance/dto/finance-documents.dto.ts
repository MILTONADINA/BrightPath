import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsUUID, IsEmail } from 'class-validator';

export class InvoicePdfDto {
  @ApiProperty()
  @IsNotEmpty()
  @IsUUID()
  invoiceId!: string;
}

export class ReceiptPdfDto {
  @ApiProperty()
  @IsNotEmpty()
  @IsUUID()
  paymentId!: string;
}

export class ReceiptEmailDto {
  @ApiProperty()
  @IsNotEmpty()
  @IsUUID()
  paymentId!: string;

  @ApiProperty()
  @IsEmail()
  recipientEmail!: string;
}
