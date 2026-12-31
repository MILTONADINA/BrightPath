import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { isEmail, isUUID } from 'class-validator';
import { PasswordPolicy } from '../password-policy';
import { signupVerificationMailbox } from '../../communication/email/system-email/resolvers/signup-verification-code.template';
import type {
  SignupAccepted,
  SignupDependencies,
  SignupRegistration,
} from './signup.contract';
import { assertSignupPractice } from './signup-practice.helper';
import { createSignupRegistration } from './signup-registration.helper';

/** Dormant NestJS backend ceremony. Never issues a session, profile or school grant. */
@Injectable()
export class SelfSignupService {
  constructor(private readonly deps: SignupDependencies) {}

  async register(
    input: { email: string; password: string; method: string },
    address: string,
  ): Promise<SignupAccepted> {
    this.live();
    if (input.method !== 'email_password')
      throw new BadRequestException('SELF_SIGNUP_METHOD_DISABLED');
    const email = this.mailbox(input.email);
    if (
      input.password.length > 1024 ||
      !PasswordPolicy.validate(input.password).valid
    )
      throw new BadRequestException('AUTH.PASSWORD.POLICY_REJECTED');
    await this.budget('register', email, address);
    return this.opaque(async (challengeId) => {
      const row = await createSignupRegistration(
        this.deps,
        email,
        input.password,
      );
      if (!row) return;
      await this.issue(row, challengeId);
    });
  }

  async resend(emailInput: string, address: string): Promise<SignupAccepted> {
    this.live();
    const email = this.mailbox(emailInput);
    await this.budget('register', email, address);
    return this.opaque(async (challengeId) => {
      const row = await this.deps.store.readEmail(email);
      if (row && ['creating', 'pending'].includes(row.state))
        await this.issue(row, challengeId);
    });
  }

  async confirm(
    challengeId: string,
    code: string,
    address: string,
  ): Promise<{ confirmed: true }> {
    this.live();
    if (!isUUID(challengeId) || !/^\d{6}$/.test(code)) throw this.invalid();
    const source = await this.deps.store.readChallenge(challengeId);
    await this.budget('confirm', source?.email ?? challengeId, address);
    const row = await this.deps.store.claim(
      challengeId,
      this.deps.crypto.proof(challengeId, code),
    );
    if (!row) throw this.invalid();
    this.live();
    const subject = await this.deps.provider.read(row.subject_id);
    if (
      !subject ||
      subject.id !== row.subject_id ||
      subject.email !== row.email
    )
      throw new ServiceUnavailableException('SELF_SIGNUP_CONFIRMATION_PENDING');
    try {
      await this.deps.provider.confirm(row.subject_id);
    } catch {
      // No retry of the side effect: read back the exact reserved subject.
    }
    if (!(await this.reconcile(row.id)))
      throw new ServiceUnavailableException('SELF_SIGNUP_CONFIRMATION_PENDING');
    return { confirmed: true };
  }

  /** Internal worker port, NOT a public resume credential or an HTTP handler. */
  async reconcile(registrationId: string): Promise<boolean> {
    this.live();
    const row = await this.deps.store.read(registrationId);
    if (!row || row.state !== 'confirming') return false;
    const subject = await this.deps.provider.read(row.subject_id);
    if (
      !subject ||
      subject.id !== row.subject_id ||
      subject.email !== row.email ||
      !subject.confirmed
    )
      return false;
    return this.deps.store.complete(row.id, row.subject_id);
  }

  private async issue(
    row: SignupRegistration,
    challengeId: string,
  ): Promise<void> {
    this.live();
    const subject = await this.deps.provider.read(row.subject_id);
    if (
      !subject ||
      subject.id !== row.subject_id ||
      subject.email !== row.email ||
      subject.confirmed
    )
      return;
    const code = this.deps.crypto.code();
    const issued = await this.deps.store.issue(
      row.id,
      challengeId,
      this.deps.crypto.proof(challengeId, code),
    );
    if (!issued?.code_expires_at) return;
    this.live();
    await this.deps.mail.send(
      { challengeId, email: issued.email, expiresAt: issued.code_expires_at },
      code,
    );
  }

  private async budget(
    action: 'register' | 'confirm',
    email: string,
    address: string,
  ): Promise<void> {
    const subjects = {
      address: this.deps.crypto.budget('address', address),
      mailbox: this.deps.crypto.budget('mailbox', email),
    };
    if (
      !(await this.deps.store.charge(
        action,
        subjects,
        this.deps.crypto.budget('global', 'self-signup'),
      ))
    )
      throw new ServiceUnavailableException({
        code: 'SELF_SIGNUP_TRY_LATER',
        message: 'SELF_SIGNUP_TRY_LATER',
      });
  }

  private async opaque(
    run: (id: string) => Promise<void>,
  ): Promise<SignupAccepted> {
    const started = performance.now();
    const challengeId = this.deps.crypto.id();
    try {
      await run(challengeId);
    } catch {
      /* Same answer for missing/existing/indeterminate; no exception payload. */
    }
    const remaining =
      (this.deps.floorMs ?? 350) - (performance.now() - started);
    if (remaining > 0)
      await new Promise<void>((resolve) =>
        setTimeout(resolve, Math.ceil(remaining)),
      );
    return { accepted: true, challenge_id: challengeId };
  }

  private mailbox(value: string): string {
    const email = signupVerificationMailbox(value);
    if (email.length > 320 || !isEmail(email))
      throw new BadRequestException('SELF_SIGNUP_INPUT_INVALID');
    return email;
  }

  private invalid(): BadRequestException {
    return new BadRequestException('SELF_SIGNUP_PROOF_INVALID');
  }

  private live(): void {
    assertSignupPractice(this.deps.environment());
  }
}
