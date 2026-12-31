import { ForbiddenException, Logger } from '@nestjs/common';
import { endAllProviderSessions } from '../auth/provider-session-revocation.helper';
import {
  assertSchoolSignupInput,
  normalizeSchoolName,
} from '../school-signup/school-signup-input.helper';
import { trialOfferUnavailable } from './signup-published-trial-offer.helper';
import type { PrismaService } from '../prisma/prisma.service';
import type { BffSessionCrypto } from '../auth/bff-session-crypto.helper';
import type { BffProviderExchange } from '../auth/bff-provider-exchange.helper';
import type { SupabaseStrategy } from '../auth/supabase.strategy';
import { BffSessionStore } from '../auth/bff-session.store';
import { readConfirmedProviderEmail } from '../auth/confirmed-provider-email.helper';
import {
  signupTransaction,
  providerSignupIdentity,
} from '../domain-persistence/tenant-provisioning-self-store.helper';
import { SchoolSignupService } from '../school-signup/school-signup.service';
import { PolicySignupFounderIssuer } from '../school-signup/school-signup-policy-issuer.helper';
import type {
  SchoolSignupInput,
  SignupAdmissionPort,
  SignupTrialPort,
} from '../school-signup/school-signup.ports';
import type { Prisma } from '@prisma/client';
import type { SignupPreSchoolStore } from './signup-pre-school.store';
import type { SignupSafeguards } from './signup-safeguards.composition';

export interface SignupSessionRevoker {
  revoke(accessToken: string, userId: string): Promise<void>;
}

/** Re-entering the account password is authentication, never payment details.
 * Provider credentials never enter the pre-school store or the HTTP response.
 * School, policy grant, trial, consumed intent and normal BFF custody all commit
 * together. A lost reply requires normal sign-in, not a second school creation.
 */
export class SignupSchoolHandoff {
  constructor(
    private readonly db: Pick<PrismaService, '$queryRaw' | '$transaction'>,
    private readonly sessions: SignupPreSchoolStore,
    private readonly crypto: BffSessionCrypto,
    private readonly provider: Pick<BffProviderExchange, 'password'> &
      SignupSessionRevoker,
    private readonly strategy: Pick<
      SupabaseStrategy,
      'validateProviderAccessToken'
    >,
    private readonly trial: SignupTrialPort<Prisma.TransactionClient>,
    private readonly admission: SignupAdmissionPort,
    private readonly lifetime: { idleMs: number; absoluteMs: number },
    private readonly offerAvailable: (country: string) => Promise<boolean>,
    private readonly safeguards: Pick<
      SignupSafeguards,
      'schoolOpened'
    > | null = null,
  ) {}
  private async revoke(accessToken: string, subject: string): Promise<void> {
    try {
      await this.provider.revoke(accessToken, subject);
    } catch {
      try {
        await this.db.$transaction((tx) => endAllProviderSessions(tx, subject));
      } catch {
        // The original refusal is still the answer.
        new Logger('SignupSchoolHandoff').error(
          'SIGNUP_PROVIDER_SESSION_REVOCATION_FAILED',
        );
      }
    }
  }
  async open(
    handle: string,
    password: string,
    intent: string,
    input: SchoolSignupInput,
  ) {
    this.admission.assertPractice();
    // A request the school write would refuse never reaches the provider.
    assertSchoolSignupInput(input, intent);
    const session = await this.sessions.read(handle);
    if (session.stage !== 'school_details' || !session.subject_id)
      throw new ForbiddenException('SCHOOL_SIGNUP_CONFIRMED_PERSON_REQUIRED');
    const subject = session.subject_id;
    const email = await readConfirmedProviderEmail(this.db, subject);
    if (!email)
      throw new ForbiddenException('SCHOOL_SIGNUP_CONFIRMED_PERSON_REQUIRED');
    // Refuse before the password reaches the provider; the transaction re-reads.
    if (!(await this.offerAvailable(input.country_code)))
      throw trialOfferUnavailable();
    // A self-registered person has no profile until now. Tenantless, keyed by
    // the confirmed provider subject; an existing profile is never touched.
    await this.db.$queryRaw`INSERT INTO public.profiles (id, email)
      VALUES (${subject}::uuid, ${email}) ON CONFLICT (id) DO NOTHING RETURNING id`;
    const credentials = await this.provider.password(email, password, {
      userId: subject,
    });
    try {
      const principal = await this.strategy.validateProviderAccessToken(
        credentials.accessToken,
      );
      if (principal.userId !== subject || principal.tenant_id !== null)
        throw new ForbiddenException('SIGNUP_PRINCIPAL_CHANGED');
      return await this.db.$transaction(async (tx) => {
        this.admission.assertPractice();
        // CAS locks custody before school creation. A late concurrent request
        // cannot mint a second normal session or revive the consumed intent.
        await this.sessions.consume(tx, session);
        const school = new SchoolSignupService(
          {
            transaction: (work) =>
              work(signupTransaction(tx, new PolicySignupFounderIssuer())),
          },
          providerSignupIdentity,
          this.trial,
          this.admission,
        );
        const result = await school.create(subject, intent, input);
        await this.safeguards?.schoolOpened(tx, {
          claimId: result.signupId,
          person: { subjectId: subject, email },
          school: {
            tenantId: result.tenantId,
            schoolId: result.schoolId,
            schoolIdentity: JSON.stringify([
              input.country_code,
              normalizeSchoolName(input.name),
              email,
            ]),
          },
        });
        const now = Date.now();
        const absoluteExpiresAt = new Date(now + this.lifetime.absoluteMs);
        const store = new BffSessionStore(tx, this.crypto);
        const attempt = await store.beginLogin(
          subject,
          new Date(
            now + Math.min(this.lifetime.idleMs, this.lifetime.absoluteMs),
          ),
        );
        const normal = await store.create(
          attempt,
          { userId: subject, tenantId: result.tenantId, scope: 'tenant' },
          credentials,
          new Date(now + this.lifetime.idleMs),
          absoluteExpiresAt,
        );
        return { ...normal, absoluteExpiresAt, result };
      });
    } catch (error) {
      // INV-AUTHZ-556: nothing was committed, so nobody holds this session.
      await this.revoke(credentials.accessToken, subject);
      throw error;
    }
  }
}
