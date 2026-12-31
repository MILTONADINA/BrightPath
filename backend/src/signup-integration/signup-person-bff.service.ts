import { ConflictException, ForbiddenException } from '@nestjs/common';
import type { SelfSignupService } from '../auth/self-signup/signup.service';
import type { SignupStore } from '../auth/self-signup/signup.store';
import type { SignupPreSchoolStore } from './signup-pre-school.store';
import type { SignupSafeguards } from './signup-safeguards.composition';
import type { ApprovedPriceReader } from '../platform-pricing/approved-price.reader';
import { signupPricePreview } from './signup-price-preview.helper';

/** The challenge id is server-held; a browser code can only confirm its own intent. */
export class SignupPersonBffService {
  constructor(
    readonly sessions: SignupPreSchoolStore,
    private readonly person: Pick<SelfSignupService, 'register' | 'confirm'>,
    private readonly registrations: Pick<SignupStore, 'readChallenge'>,
    private readonly safeguards: Pick<
      SignupSafeguards,
      'reserve' | 'registered' | 'confirmed'
    > | null = null,
    private readonly prices: Pick<ApprovedPriceReader, 'find'> | null = null,
  ) {}
  /** A confirmed person, and nobody else, is shown the published price. */
  private async schoolStep() {
    const stage = 'school_details' as const;
    if (!this.prices) return { stage };
    return { stage, price: await signupPricePreview(this.prices) };
  }
  async resume(handle: string) {
    const row = await this.sessions.read(handle);
    if (row.stage === 'registering')
      throw new ConflictException('SIGNUP_OUTCOME_UNKNOWN');
    return row.stage === 'school_details'
      ? this.schoolStep()
      : { stage: row.stage };
  }
  async register(
    handle: string,
    input: { email: string; password: string },
    address: string,
  ) {
    const row = await this.sessions.claimRegistration(handle);
    let challengeId: string;
    try {
      // Budgets are reserved before any provider or mail effect.
      const reservationId = await this.safeguards?.reserve({
        email: input.email,
        address,
        deviceHandle: row.id,
      });
      const accepted = await this.person.register(
        { ...input, method: 'email_password' },
        address,
      );
      challengeId = accepted.challenge_id;
      if (reservationId)
        await this.safeguards?.registered({
          id: challengeId,
          email: input.email,
          reservationId,
        });
    } catch (error) {
      await this.sessions.registered(row, null);
      throw error;
    }
    await this.sessions.registered(row, challengeId);
    return { stage: 'confirm_email' as const };
  }
  async confirm(handle: string, code: string, address: string) {
    const row = await this.sessions.read(handle);
    if (row.stage !== 'confirm_email' || !row.challenge_id) {
      throw new ForbiddenException('SELF_SIGNUP_PROOF_INVALID');
    }
    // A completed provider confirmation with a lost local acknowledgement is
    // recovered from the bound server record, never by caller email or subject.
    let registration = await this.registrations.readChallenge(row.challenge_id);
    if (registration?.state !== 'confirmed') {
      await this.person.confirm(row.challenge_id, code, address);
      registration = await this.registrations.readChallenge(row.challenge_id);
    }
    if (
      !registration ||
      registration.state !== 'confirmed' ||
      !registration.verified_at
    ) {
      throw new ForbiddenException('SELF_SIGNUP_PROOF_INVALID');
    }
    await this.safeguards?.confirmed({
      subjectId: registration.subject_id,
      email: registration.email,
    });
    await this.sessions.confirmed(row, registration.subject_id);
    return this.schoolStep();
  }
}
