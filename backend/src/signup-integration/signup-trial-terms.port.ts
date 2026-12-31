import type { Prisma } from '@prisma/client';

type Connection = Pick<Prisma.TransactionClient, '$queryRaw'>;

/** The effective published trial terms of one country, with the publication
 * record that approved them and the price list they were published against.
 */
export interface SignupTrialTerms {
  terms_id: string;
  version: number;
  length_days: number;
  sms_allowance: number;
  effective_at: Date;
  publication_id: string;
  recorded_at: Date;
  price_list_id: string;
}

/** The price list owns the publication; sign-up only asks. Null means nothing
 * effective is published for the country (INV-AUTHZ-554).
 */
export interface SignupTrialTermsSource {
  read(
    connection: Connection,
    country: string,
  ): Promise<SignupTrialTerms | null>;
}

export const SIGNUP_TRIAL_TERMS = Symbol('SIGNUP_TRIAL_TERMS');

/** A source that publishes nothing. The module binds the price list instead. */
export const refusingSignupTrialTerms: SignupTrialTermsSource = {
  read: () => Promise.resolve(null),
};
