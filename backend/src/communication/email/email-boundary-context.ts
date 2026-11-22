import type { EmailEffectContext } from './email-effect-delivery.helper';
import type { SystemEmailContext } from './system-email/system-email-boundary.types';

/** Explicit internal authority branch. Legacy tenant callers retain their stricter contract. */
export type EmailBoundaryContext =
  ({ readonly kind: 'tenant' } & EmailEffectContext) | SystemEmailContext;
export type EmailDeliveryContext = EmailBoundaryContext | EmailEffectContext;
