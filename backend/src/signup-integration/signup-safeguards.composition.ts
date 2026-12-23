import { ForbiddenException, HttpException, HttpStatus } from '@nestjs/common';
import { createHmac, randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { SignupBudgetsService } from '../signup-safeguards/signup-budgets.service';
import { SignupContinuationService } from '../signup-safeguards/signup-continuation.service';
import { SignupProgressService } from '../signup-safeguards/signup-progress.service';
import { SignupReaperService } from '../signup-safeguards/signup-reaper.service';
import { SignupTrialService } from '../signup-safeguards/signup-trial.service';
import {
  SIGNUP_CONTINUATION_REPLY,
  type SignupDatabase,
  SignupDeliveryPort,
  SignupIdentityPort,
  SignupOperatorPort,
  SignupSql,
} from '../signup-safeguards/signup-safeguards.ports';
import { signupSafeguardSql } from './signup-safeguards-sql.helper';

type Connection = Pick<Prisma.TransactionClient, '$queryRaw'>;
export interface SignupPerson {
  subjectId: string;
  email: string;
}
export interface SignupSchoolBinding {
  tenantId: string;
  schoolId: string;
  /** The school as this owner submitted it; a display name alone is not one. */
  schoolIdentity: string;
}
export interface SignupSafeguardsOptions {
  db: Pick<PrismaService, '$transaction'>;
  digestKey: Buffer;
  policyVersion: string;
  admission: { assertPractice(): void };
  delivery: SignupDeliveryPort;
}

/** No authority records an operator exception yet: every decision refuses. */
export const refusingSignupOperator: SignupOperatorPort = {
  authorize: () =>
    Promise.reject(
      new ForbiddenException({
        code: 'SIGNUP_OPERATOR_AUTHORITY_UNAVAILABLE',
        message: 'SIGNUP_OPERATOR_AUTHORITY_UNAVAILABLE',
      }),
    ),
};

/** Keyed and domain separated: no mailbox or address is stored in the clear. */
export function signupSafeguardDigest(
  key: Buffer,
): SignupIdentityPort['digest'] {
  return (kind, value) =>
    createHmac('sha256', key)
      .update(`signup-safeguard:v1\u0000${kind}\u0000${value}`)
      .digest('hex');
}

/** Built per operation from facts the server has already verified; a fact that
 * was not supplied refuses. */
export function signupIdentities(
  digest: SignupIdentityPort['digest'],
  deviceHandle: string,
  person?: SignupPerson,
  school?: SignupSchoolBinding,
): SignupIdentityPort {
  return {
    digest,
    device: () => Promise.resolve(deviceHandle),
    verifiedOwner: () =>
      person
        ? Promise.resolve({
            subjectId: person.subjectId,
            mailboxDigest: digest('mailbox', person.email.trim().toLowerCase()),
          })
        : Promise.reject(new Error('SIGNUP_OWNER_PROOF_INVALID')),
    schoolBinding: () =>
      school
        ? Promise.resolve(school)
        : Promise.reject(new Error('SIGNUP_TRIAL_SCHOOL_REQUIRED')),
  };
}

/** The delivered safeguard services over the practice database. */
export function createSignupSafeguards(options: SignupSafeguardsOptions) {
  const { db, admission, policyVersion } = options;
  const database: SignupDatabase = {
    transaction: (work) =>
      db.$transaction((tx) => work(signupSafeguardSql(tx))),
  };
  const runtime = {
    get practice() {
      admission.assertPractice();
      return true;
    },
    releaseRestricted: false,
  };
  const digest = signupSafeguardDigest(options.digestKey);
  const identities = (
    deviceHandle: string,
    person?: SignupPerson,
    school?: SignupSchoolBinding,
  ) => signupIdentities(digest, deviceHandle, person, school);
  const pendingId = async (sql: SignupSql, email: string) => {
    const { rows } = await sql.query<{ id: string }>(
      `SELECT id FROM public.signup_safeguard_registrations
       WHERE mailbox_digest = $1 AND status = 'pending' AND step <> 'complete'`,
      [digest('mailbox', email.trim().toLowerCase())],
    );
    return rows[0]?.id ?? null;
  };
  const inTransaction = (tx: Connection): SignupDatabase => ({
    transaction: (work) => work(signupSafeguardSql(tx)),
  });

  return {
    budgets: new SignupBudgetsService(database, identities(''), runtime),
    continuations: new SignupContinuationService(
      database,
      identities(''),
      options.delivery,
      runtime,
    ),
    reaper: new SignupReaperService(database, runtime),
    trials: new SignupTrialService(
      database,
      identities(''),
      refusingSignupOperator,
      runtime,
    ),

    /** Before any provider or mail effect. Returns the single-use reservation. */
    async reserve(input: {
      email: string;
      address: string;
      deviceHandle: string;
    }): Promise<string> {
      const requestId = randomUUID();
      const { admitted } = await new SignupBudgetsService(
        database,
        identities(input.deviceHandle),
        runtime,
      ).reserve({
        requestId,
        purpose: 'registration',
        policyVersion,
        address: input.address,
        mailbox: input.email,
        deviceHandle: input.deviceHandle,
      });
      if (!admitted)
        throw new HttpException(
          { code: 'SELF_SIGNUP_TRY_LATER', message: 'SELF_SIGNUP_TRY_LATER' },
          HttpStatus.TOO_MANY_REQUESTS,
        );
      return requestId;
    },

    /** Same answer whether or not the mailbox has a saved sign-up. */
    async requestContinuation(input: {
      email: string;
      address: string;
      deviceHandle: string;
    }) {
      const reservationId = randomUUID();
      const { admitted } = await new SignupBudgetsService(
        database,
        identities(input.deviceHandle),
        runtime,
      ).reserve({
        requestId: reservationId,
        purpose: 'continuation',
        policyVersion,
        address: input.address,
        mailbox: input.email,
        deviceHandle: input.deviceHandle,
      });
      if (admitted)
        await this.continuations.issue({
          mailbox: input.email,
          reservationId,
        });
      return SIGNUP_CONTINUATION_REPLY;
    },

    /** One pending record per mailbox; a repeat keeps the existing one. */
    async registered(input: {
      id: string;
      email: string;
      reservationId: string;
    }): Promise<void> {
      const held = await database.transaction((sql) =>
        pendingId(sql, input.email),
      );
      if (held) return;
      await new SignupProgressService(
        database,
        identities(''),
        runtime,
      ).register({
        id: input.id,
        mailbox: input.email,
        reservationId: input.reservationId,
      });
    },

    async confirmed(person: SignupPerson): Promise<void> {
      const id = await database.transaction((sql) =>
        pendingId(sql, person.email),
      );
      if (!id) return;
      await new SignupProgressService(
        database,
        identities('', person),
        runtime,
      ).confirm(id);
    },

    /** On the school-creation transaction: bind the school, claim the single
     * trial eligibility and close the record. A refusal rolls the school back.
     * A record already reaped or never written claims nothing; the school
     * commit's own one-per-owner constraint still holds. */
    async schoolOpened(
      tx: Connection,
      input: {
        claimId: string;
        person: SignupPerson;
        school: SignupSchoolBinding;
      },
    ): Promise<void> {
      const transaction = inTransaction(tx);
      const id = await transaction.transaction((sql) =>
        pendingId(sql, input.person.email),
      );
      if (!id) return;
      const port = identities('', input.person, input.school);
      const progress = new SignupProgressService(transaction, port, runtime);
      const row = await progress.confirm(id);
      await progress.attachSchool(id);
      const trials = new SignupTrialService(
        transaction,
        port,
        refusingSignupOperator,
        runtime,
      );
      await transaction.transaction((sql) =>
        trials.claimInTransaction(sql, {
          id: input.claimId,
          registrationId: id,
        }),
      );
      await progress.checkpoint({
        id,
        revision: row.revision,
        step: 'complete',
        checkpoint: { quoteRef: null, paymentAttemptRef: null },
      });
    },
  };
}
export type SignupSafeguards = ReturnType<typeof createSignupSafeguards>;
