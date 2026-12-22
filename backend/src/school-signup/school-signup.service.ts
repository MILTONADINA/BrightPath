import { ConflictException, ForbiddenException } from '@nestjs/common';
import {
  assertSchoolSignupInput,
  normalizeSchoolName,
} from './school-signup-input.helper';
import type {
  SchoolSignupInput,
  SchoolSignupStore,
  SignupAdmissionPort,
  SignupIdentityPort,
  SignupResult,
  SignupTrialPort,
} from './school-signup.ports';

/** O-53-4: clients discriminate by code; the message repeats it for logs. */
const refusal = (code: string) => ({ code, message: code });

/** Dark NestJS application path, separate from operator provisioning and legacy Edge/RPC. */
export class SchoolSignupService<Tx> {
  constructor(
    private readonly store: SchoolSignupStore<Tx>,
    private readonly identity: SignupIdentityPort<Tx>,
    private readonly trial: SignupTrialPort<Tx>,
    private readonly admission: SignupAdmissionPort,
  ) {}

  async create(
    sessionSubject: string,
    idempotencyKey: string,
    input: SchoolSignupInput,
  ): Promise<SignupResult> {
    this.admission.assertPractice();
    assertSchoolSignupInput(input, idempotencyKey);
    const normalizedName = normalizeSchoolName(input.name);
    const request = JSON.stringify([
      input.name,
      input.country_code,
      input.institution_type,
      input.topology,
      input.expected_student_count,
    ]);
    return this.store.transaction(async (tx) => {
      // Subject comes from the server session port, not any school-description field.
      await tx.lock([`founder:${sessionSubject}`]);
      const email = await this.identity.confirmedEmail(
        tx.connection,
        sessionSubject,
      );
      if (!email)
        throw new ForbiddenException('SCHOOL_SIGNUP_CONFIRMED_PERSON_REQUIRED');
      await tx.lock([
        `email:${email}`,
        `name:${input.country_code}:${normalizedName}`,
      ]);
      const replay = await tx.replay(sessionSubject, idempotencyKey);
      if (replay) {
        if (replay.request !== request)
          throw new ConflictException('SCHOOL_SIGNUP_INTENT_CHANGED');
        return replay.result;
      }
      const policy = await tx.policy();
      const counts = await tx.counts(sessionSubject, email);
      const decisionId = await tx.decision(
        sessionSubject,
        email,
        idempotencyKey,
      );
      // A recorded operator decision is the only way past a repeat submission.
      if (
        !decisionId &&
        (await tx.ownDuplicate(
          sessionSubject,
          email,
          normalizedName,
          input.country_code,
        ))
      ) {
        throw new ConflictException(refusal('SCHOOL_SIGNUP_DUPLICATE_SCHOOL'));
      }
      if (
        (counts.person >= policy.maxSchoolsPerPerson ||
          counts.email >= policy.maxSchoolsPerEmail) &&
        !decisionId
      ) {
        throw new ForbiddenException(
          refusal('SCHOOL_SIGNUP_OPERATOR_DECISION_REQUIRED'),
        );
      }
      const duplicateReviewRequired = await tx.duplicate(
        normalizedName,
        input.country_code,
      );
      const scope = await tx.create(input);
      await tx.bindFounder(scope, sessionSubject);
      const grantId = await tx.grantFounder(scope, sessionSubject);
      const window = await this.trial.open(tx.connection, {
        ...scope,
        founderSubject: sessionSubject,
        verifiedEmail: email,
        countryCode: input.country_code,
        expectedStudentCount: input.expected_student_count,
        duplicateReviewRequired,
        operatorDecisionId: decisionId,
      });
      if (
        !Number.isFinite(window.startsAt.getTime()) ||
        !Number.isFinite(window.endsAt.getTime()) ||
        window.endsAt <= window.startsAt
      ) {
        throw new ConflictException('SCHOOL_SIGNUP_TRIAL_WINDOW_INVALID');
      }
      const result: SignupResult = {
        ...scope,
        grantId,
        duplicateReviewRequired,
        trialStartsAt: window.startsAt.toISOString(),
        trialEndsAt: window.endsAt.toISOString(),
      };
      await tx.finish({
        subject: sessionSubject,
        email,
        idempotencyKey,
        request,
        policyVersion: policy.version,
        decisionId,
        normalizedName,
        country: input.country_code,
        expectedStudentCount: input.expected_student_count,
        result,
      });
      return result;
    });
  }
}
