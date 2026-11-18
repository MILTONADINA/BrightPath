import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

/**
 * BPB-ALUMNI-CONTRIBUTION-MODEL - ledger-derived donation totals contract
 * (FR-006, US-44.3, SC-003) for the deprecated GET /alumni/donations/stats.
 *
 * Every amount is an exact-money decimal STRING from the finance ledger,
 * grouped by currency; nothing is summed across currencies and no typed
 * alumni amount contributes.
 */

export class AlumniContributionDonationStatsQueryDto {
  @ApiPropertyOptional({
    description:
      'School-local calendar year of the settlement (receipt) instant; legacy rows use their recorded contribution date',
    minimum: 1900,
    maximum: 2200,
    example: 2026,
  })
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(1900)
  @Max(2200)
  year?: number;
}

export class AlumniContributionCurrencyTotalDto {
  @ApiProperty({ description: 'ISO-4217 currency code', example: 'KES' })
  currency!: string;

  @ApiProperty({
    description: 'Exact decimal total of settled amounts in this currency',
    example: '5000.00',
  })
  amount!: string;

  @ApiProperty({ description: 'Settled records in this currency', minimum: 0 })
  count!: number;
}

export class AlumniContributionDonationStatsDto {
  @ApiProperty({ enum: ['finance_ledger'] })
  source!: 'finance_ledger';

  @ApiProperty({
    description: 'Settled, same-currency, reconciled finance records',
    minimum: 0,
  })
  totalDonations!: number;

  @ApiProperty({
    description:
      "Exact total when exactly one currency was proved ('0.00' when none); null when more than one currency or when the scope is incomplete",
    type: String,
    nullable: true,
    example: '5000.00',
  })
  totalAmount!: string | null;

  @ApiProperty({
    description: 'Currency of totalAmount; null unless exactly one currency',
    type: String,
    nullable: true,
  })
  currency!: string | null;

  @ApiProperty({ description: 'More than one currency was proved' })
  mixedCurrency!: boolean;

  @ApiProperty({ type: [AlumniContributionCurrencyTotalDto] })
  amountsByCurrency!: AlumniContributionCurrencyTotalDto[];

  @ApiProperty({
    description:
      'Claims that add nothing: unreconciled, ledger-corrected and legacy unverified',
    minimum: 0,
  })
  unprovedCount!: number;

  @ApiProperty({
    description:
      'Finance records whose settlement or references do not resolve or do not match the currency',
    minimum: 0,
  })
  unreconciledCount!: number;

  @ApiProperty({
    description: 'Finance records the ledger reports as reversed or refunded',
    minimum: 0,
  })
  ledgerCorrectedCount!: number;

  @ApiProperty({
    description: 'Legacy typed-amount records (LEGACY_UNVERIFIED)',
    minimum: 0,
  })
  legacyUnverifiedCount!: number;

  @ApiProperty({
    description:
      'False when the scope exceeds the bounded scan; no total is shown then',
  })
  complete!: boolean;
}
