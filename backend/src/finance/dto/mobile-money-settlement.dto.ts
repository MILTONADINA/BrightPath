import {
  Equals,
  IsBoolean,
  IsEnum,
  IsISO8601,
  IsObject,
  IsString,
  Matches,
  IsUUID,
  MaxLength,
  MinLength,
  Validate,
  ValidationArguments,
  ValidatorConstraint,
  ValidatorConstraintInterface,
  ValidateIf,
} from 'class-validator';
import { IsExactMoney } from '../../common/exact-money.decorator';
import { IsCanonicalCurrencyCode } from '../../common/canonical-currency.decorator';

export enum MobileMoneySettlementKind {
  FEE = 'fee',
  SUBSCRIPTION = 'subscription',
}

export enum MobileMoneySettlementProvider {
  MPESA = 'mpesa',
  AIRTEL = 'airtel',
  MTN = 'mtn',
  STRIPE = 'stripe',
}

@ValidatorConstraint({
  name: 'mobileSettlementProviderProvenance',
  async: false,
})
class MobileSettlementProviderProvenance implements ValidatorConstraintInterface {
  validate(_value: unknown, args: ValidationArguments): boolean {
    const dto = args.object as MobileMoneySettlementDto;
    if (dto.provider === MobileMoneySettlementProvider.STRIPE) {
      return (
        dto.kind === MobileMoneySettlementKind.FEE &&
        dto.provider_source === 'tenant' &&
        typeof dto.provider_livemode === 'boolean'
      );
    }
    return (
      dto.provider_source === undefined && dto.provider_livemode === undefined
    );
  }

  defaultMessage(): string {
    return 'provider provenance does not match the settlement provider';
  }
}

/** One validated contract for every provider-neutral mobile-money settlement. */
export class MobileMoneySettlementDto {
  @IsEnum(MobileMoneySettlementKind)
  kind!: MobileMoneySettlementKind;

  @IsEnum(MobileMoneySettlementProvider)
  @Validate(MobileSettlementProviderProvenance)
  provider!: MobileMoneySettlementProvider;

  /** Exact Stripe event mode; present only for tenant Stripe fee capture. */
  @IsBoolean()
  @ValidateIf(
    (dto: MobileMoneySettlementDto) =>
      dto.provider === MobileMoneySettlementProvider.STRIPE,
  )
  provider_livemode?: boolean;

  /** Stripe fee capture is authenticated by that tenant's merchant secret. */
  @Equals('tenant')
  @ValidateIf(
    (dto: MobileMoneySettlementDto) =>
      dto.provider === MobileMoneySettlementProvider.STRIPE,
  )
  provider_source?: 'tenant';

  @IsUUID()
  payment_id!: string;

  @IsUUID()
  tenant_id!: string;

  /** Exact provider transaction identity observed by the authenticated caller. */
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  @Matches(/^[A-Za-z0-9_-]+$/)
  provider_reference!: string;

  @IsISO8601({ strict: true, strictSeparator: true })
  processed_at!: string;

  /** Provider-observed captured amount; JSON numbers are intentionally refused. */
  @IsExactMoney({ min: '0.01', max: '99999999.99' })
  provider_amount!: string;

  /** Provider-observed ISO-4217 unit, normalized before this boundary. */
  @IsCanonicalCurrencyCode()
  provider_currency!: string;

  @ValidateIf(
    (dto: MobileMoneySettlementDto) =>
      dto.kind === MobileMoneySettlementKind.FEE,
  )
  @IsObject()
  metadata?: Record<string, unknown>;
}
