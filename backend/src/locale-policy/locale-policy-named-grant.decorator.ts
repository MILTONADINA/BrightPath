import { SetMetadata } from '@nestjs/common';

export const LOCALE_NAMED_GRANT_ONLY_KEY = 'localePolicy:namedGrantOnly';

/**
 * features/feature-24 SV-4: this controller admits only the stored named grant,
 * although its operation id is role-held for the level routes (LG-6).
 */
export const LocalePolicyNamedGrantOnly = () =>
  SetMetadata(LOCALE_NAMED_GRANT_ONLY_KEY, true);
