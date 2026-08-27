import {
  Equals,
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Validate,
  ValidateIf,
  ValidationArguments,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';

const PROVIDER_ID = /^[A-Za-z0-9_-]+$/;
const EXACT_MONEY = /^(?!0\.00$)(?:0|[1-9]\d{0,12})\.\d{2}$/;
const EXACT_NON_NEGATIVE_MONEY = /^(?:0|[1-9]\d{0,12})\.\d{2}$/;
const SUBSCRIPTION_MONEY = /^(?:0|[1-9]\d{0,7})\.\d{2}$/;
const POSITIVE_SUBSCRIPTION_MONEY = /^(?!0\.00$)(?:0|[1-9]\d{0,7})\.\d{2}$/;

@ValidatorConstraint({ name: 'stripeMoneyFitsDomain', async: false })
class StripeMoneyFitsDomain implements ValidatorConstraintInterface {
  validate(value: unknown, args: ValidationArguments): boolean {
    if (typeof value !== 'string') return false;
    const dto = args.object as ApplyStripeFinancialEffectDto;
    return dto.payment_domain === StripeFinancialPaymentDomain.SUBSCRIPTION
      ? SUBSCRIPTION_MONEY.test(value)
      : EXACT_NON_NEGATIVE_MONEY.test(value);
  }

  defaultMessage(): string {
    return 'money exceeds the applied payment column precision';
  }
}

export class ReserveStripeSubscriptionDto {
  @IsUUID()
  invoice_id!: string;

  @IsUUID()
  tenant_id!: string;
}

export enum StripeSubscriptionSourceStatus {
  PENDING = 'pending',
  FAILED = 'failed',
}

export enum StripeSubscriptionTargetStatus {
  COMPLETED = 'completed',
  FAILED = 'failed',
  CANCELLED = 'cancelled',
}

export class ReconcileStripeSubscriptionDto {
  @IsUUID()
  tenant_id!: string;

  @IsString()
  @MaxLength(255)
  @Matches(PROVIDER_ID)
  payment_reference!: string;

  @IsEnum(StripeSubscriptionSourceStatus)
  from_status!: StripeSubscriptionSourceStatus;

  @IsEnum(StripeSubscriptionTargetStatus)
  status!: StripeSubscriptionTargetStatus;

  /** Exact captured/attempted Stripe amount, never a JSON number. */
  @IsString()
  @Matches(POSITIVE_SUBSCRIPTION_MONEY)
  provider_amount!: string;

  /** Canonical provider denomination; lower-case aliases are rejected. */
  @IsString()
  @Matches(/^[A-Z]{3}$/)
  provider_currency!: string;

  /** Stripe event mode, proven by the platform signing secret at the Edge. */
  @IsBoolean()
  provider_livemode!: boolean;

  /** Subscription collections may originate only from the platform account. */
  @Equals('platform')
  provider_source!: 'platform';
}

export enum StripeFinancialPaymentDomain {
  FEE = 'fee',
  SUBSCRIPTION = 'subscription',
}

export enum StripeProviderSource {
  TENANT = 'tenant',
  PLATFORM = 'platform',
}

export enum StripeFinancialEffectType {
  REFUND = 'refund',
  REFUND_FAILURE = 'refund_failure',
  DISPUTE = 'dispute',
}

export class ApplyStripeFinancialEffectDto {
  @IsEnum(StripeFinancialPaymentDomain)
  payment_domain!: StripeFinancialPaymentDomain;

  @IsUUID()
  payment_id!: string;

  @IsUUID()
  tenant_id!: string;

  @IsBoolean()
  provider_livemode!: boolean;

  @IsEnum(StripeProviderSource)
  provider_source!: StripeProviderSource;

  /** Exact Stripe charge denomination carried by the authenticated event. */
  @IsString()
  @Matches(/^[A-Z]{3}$/)
  provider_currency!: string;

  @IsString()
  @MaxLength(128)
  @Matches(PROVIDER_ID)
  event_id!: string;

  @IsEnum(StripeFinancialEffectType)
  effect_type!: StripeFinancialEffectType;

  @IsString()
  @MaxLength(128)
  @Matches(PROVIDER_ID)
  effect_id!: string;

  @IsString()
  @Matches(EXACT_MONEY)
  @Validate(StripeMoneyFitsDomain)
  original_amount!: string;

  @ValidateIf(
    (dto: ApplyStripeFinancialEffectDto) =>
      dto.effect_type !== StripeFinancialEffectType.DISPUTE,
  )
  @IsString()
  @Matches(EXACT_NON_NEGATIVE_MONEY)
  @Validate(StripeMoneyFitsDomain)
  refunded_amount?: string | null;

  @ValidateIf(
    (dto: ApplyStripeFinancialEffectDto) =>
      dto.effect_type === StripeFinancialEffectType.DISPUTE,
  )
  @IsString()
  @Matches(EXACT_NON_NEGATIVE_MONEY)
  @Validate(StripeMoneyFitsDomain)
  dispute_amount?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  provider_status?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  failure_reason?: string | null;
}
