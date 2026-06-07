import { ApiProperty } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  IsNumber,
  IsUUID,
  Min,
  MaxLength,
} from 'class-validator';

export class MpesaInitiateDto {
  @ApiProperty()
  @IsNotEmpty()
  @IsUUID()
  invoiceId!: string;

  @ApiProperty({ example: '254712345678' })
  @IsNotEmpty()
  @IsString()
  @MaxLength(20)
  phoneNumber!: string;

  @ApiProperty({ example: 5000 })
  @IsNumber()
  @Min(1)
  amount!: number;
}

export class StripeIntentDto {
  @ApiProperty()
  @IsNotEmpty()
  @IsUUID()
  invoiceId!: string;

  @ApiProperty({ example: 5000 })
  @IsNumber()
  @Min(1)
  amount!: number;
}

export class MobileMoneyInitiateDto {
  @ApiProperty({ example: '256772123456' })
  @IsNotEmpty()
  @IsString()
  @MaxLength(20)
  phone!: string;

  @ApiProperty({ example: 5000 })
  @IsNumber()
  @Min(1)
  amount!: number;

  @ApiProperty()
  @IsNotEmpty()
  @IsString()
  @MaxLength(100)
  reference!: string;
}
