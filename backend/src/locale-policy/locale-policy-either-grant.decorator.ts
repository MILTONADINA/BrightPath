import { SetMetadata } from '@nestjs/common';

export const LOCALE_EITHER_GRANT_KEY = 'localePolicy:eitherGrant';

/**
 * features/feature-24 SV-4: this read admits the stored named grant or the
 * stored administrator grant that opens the level screen using it. Every other
 * level route asks the one grant its operation id names (LG-6).
 */
export const LocalePolicyEitherGrant = () =>
  SetMetadata(LOCALE_EITHER_GRANT_KEY, true);
