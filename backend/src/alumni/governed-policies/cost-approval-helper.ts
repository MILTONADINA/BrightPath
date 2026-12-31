import type { Prisma } from '@prisma/client';
import {
  ALUMNI_COMMUNICATION_PURPOSES,
  ALUMNI_PAID_CHANNELS,
  type AlumniCommunicationChannel,
  type AlumniCommunicationPurpose,
} from '../../common/capabilities/alumni-jobs-community.capabilities';
import { ISO_4217_MINOR_EXPONENT } from '../../finance-adjustments/finance-adjustments-money.helper';
import { unavailable } from './governed-policy-helper';

export interface CostTarget {
  purpose: AlumniCommunicationPurpose;
  channel: AlumniCommunicationChannel;
}

export interface CostRequestValues extends CostTarget {
  budgetReference: string;
  /** Whole minor units of `currency` as exact decimal text. */
  amountMinor: string;
  currency: string;
  expiresAt: string | null;
}

export const COST_AMOUNT_PATTERN = /^[1-9][0-9]{0,17}$/;
export const COST_CURRENCY_PATTERN = /^[A-Z]{3}$/;

export function costTarget(input: CostTarget): CostTarget {
  if (
    !ALUMNI_COMMUNICATION_PURPOSES.includes(input.purpose) ||
    !ALUMNI_PAID_CHANNELS.includes(input.channel)
  )
    unavailable('ALUMNI_POLICY_VALUES_INVALID');
  return { purpose: input.purpose, channel: input.channel };
}

export function costValues(input: CostRequestValues): CostRequestValues {
  const reference = input.budgetReference?.trim();
  if (
    !reference ||
    reference.length > 200 ||
    typeof input.amountMinor !== 'string' ||
    !COST_AMOUNT_PATTERN.test(input.amountMinor) ||
    !COST_CURRENCY_PATTERN.test(input.currency) ||
    // Minor units mean nothing in a currency with no exponent (CO-4).
    !Object.hasOwn(ISO_4217_MINOR_EXPONENT, input.currency)
  )
    unavailable('ALUMNI_POLICY_VALUES_INVALID');
  const expiry = input.expiresAt === null ? null : new Date(input.expiresAt);
  if (expiry && !Number.isFinite(expiry.getTime()))
    unavailable('ALUMNI_POLICY_WINDOW_INVALID');
  return {
    ...costTarget(input),
    budgetReference: reference,
    amountMinor: input.amountMinor,
    currency: input.currency,
    expiresAt: expiry?.toISOString() ?? null,
  };
}

export function storedCostValues(value: Prisma.JsonValue): CostRequestValues {
  if (
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    typeof value.purpose !== 'string' ||
    typeof value.channel !== 'string' ||
    typeof value.budgetReference !== 'string' ||
    typeof value.amountMinor !== 'string' ||
    typeof value.currency !== 'string' ||
    (value.expiresAt !== null && typeof value.expiresAt !== 'string')
  )
    unavailable('ALUMNI_POLICY_VALUES_INVALID');
  return costValues({
    // Membership in both closed lists is checked by costTarget.
    purpose: value.purpose as AlumniCommunicationPurpose,
    channel: value.channel as AlumniCommunicationChannel,
    budgetReference: value.budgetReference,
    amountMinor: value.amountMinor,
    currency: value.currency,
    expiresAt: value.expiresAt,
  });
}
