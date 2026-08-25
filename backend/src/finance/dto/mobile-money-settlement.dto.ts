import {
  IsEnum,
  IsISO8601,
  IsObject,
  IsUUID,
  ValidateIf,
} from 'class-validator';

export enum MobileMoneySettlementKind {
  FEE = 'fee',
  SUBSCRIPTION = 'subscription',
}

/** One validated contract for every provider-neutral mobile-money settlement. */
export class MobileMoneySettlementDto {
  @IsEnum(MobileMoneySettlementKind)
  kind!: MobileMoneySettlementKind;

  @IsUUID()
  payment_id!: string;

  @IsUUID()
  tenant_id!: string;

  @IsISO8601({ strict: true, strictSeparator: true })
  processed_at!: string;

  @ValidateIf(
    (dto: MobileMoneySettlementDto) =>
      dto.kind === MobileMoneySettlementKind.FEE,
  )
  @IsObject()
  metadata?: Record<string, unknown>;
}
