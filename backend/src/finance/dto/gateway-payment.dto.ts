import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  IsInt,
  IsUUID,
  IsOptional,
  Min,
  Max,
  MaxLength,
} from 'class-validator';
import { IsExactMoney } from '../../common/exact-money.decorator';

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
  @IsInt()
  @Min(1)
  @Max(100_000_000)
  amount!: number; // justified: INV-MONEY-002 — whole-KES provider unit; @IsInt + the charge guard require a safe integer before Daraja.
}

export class StripeIntentDto {
  @ApiProperty()
  @IsNotEmpty()
  @IsUUID()
  invoiceId!: string;

  @ApiProperty({ example: '5000.00', type: String })
  @IsExactMoney({ min: '0.01', max: '100000000' })
  amount!: string;
}

export class MobileMoneyInitiateDto {
  @ApiProperty()
  @IsNotEmpty()
  @IsUUID()
  invoiceId!: string;

  @ApiProperty({ example: '256772123456' })
  @IsNotEmpty()
  @IsString()
  @MaxLength(20)
  phone!: string;

  @ApiProperty({ example: '5000.00', type: String })
  @IsExactMoney({ min: '0.01', max: '100000000' })
  amount!: string;

  @ApiPropertyOptional({
    deprecated: true,
    description:
      'Ignored legacy client reference; the server creates the provider reference.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  reference?: string;
}

/**
 * Parent/student self-service bank-transfer submission. The caller declares a
 * transfer they have already made into the school bank account; the backend
 * records a PENDING bank_transfer payments row for later admin reconciliation.
 * student_id is DERIVED server-side from the invoice (never the client), so this
 * DTO carries only the invoice, the amount, and optional supporting references.
 */
export class PayableBankAccountsQueryDto {
  @ApiProperty({ description: 'Invoice whose currency selects destinations' })
  @IsNotEmpty()
  @IsUUID()
  invoice_id!: string;
}

export class BankTransferDto {
  @ApiProperty()
  @IsNotEmpty()
  @IsUUID()
  invoice_id!: string;

  @ApiProperty({ example: '5000.00', type: String })
  @IsExactMoney({ min: '0.01', max: '100000000' })
  amount!: string;

  @ApiProperty({
    description: 'Bank transaction reference the payer enters from their bank',
    example: 'FT26ABC1234',
  })
  @IsNotEmpty()
  @IsString()
  @MaxLength(255)
  payment_reference!: string;

  @ApiPropertyOptional({ description: 'Free-text notes from the payer' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;

  @ApiProperty({
    description: 'Which configured school bank account the transfer targeted',
  })
  @IsUUID()
  bank_account_id!: string;
}
