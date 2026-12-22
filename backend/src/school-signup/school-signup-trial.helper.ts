import { ForbiddenException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { TrialLifecycleService } from '../tenancy-lifecycle/trial-lifecycle.service';
import { readTrialAccount } from '../tenancy-lifecycle/trial-lifecycle-sql.helper';
import {
  UnconfiguredSchoolPayment,
  type TrialClock,
  type TrialOpeningPort,
  type TrialRuntimePort,
  type TrialSql,
} from '../tenancy-lifecycle/trial-lifecycle.port';
import type { SignupTrialPort } from './school-signup.ports';

type Connection = Pick<Prisma.TransactionClient, '$queryRaw'>;

/** BP-SAAS-TRIAL-001: join the delivered lifecycle to the founder's transaction.
 * Opening authority must read through the supplied connection, never a pool or
 * a remote provider. This adapter neither approves an offer nor mints a grant.
 */
export function schoolSignupTrial(
  opening: (connection: Connection) => TrialOpeningPort,
  runtime: TrialRuntimePort,
  clock: TrialClock,
): SignupTrialPort<Connection> {
  return {
    async open(connection, input) {
      runtime.assertPractice();
      const scope = { tenantId: input.tenantId, schoolId: input.schoolId };
      const source = opening(connection);
      const owner = await source.verifiedOwner(scope);
      if (
        !owner ||
        owner.subjectId !== input.founderSubject ||
        owner.emailIdentity !== input.verifiedEmail
      ) {
        throw new ForbiddenException('SCHOOL_SIGNUP_CONFIRMED_PERSON_REQUIRED');
      }
      const sql: TrialSql = {
        query: <T extends object>(statement: Prisma.Sql) =>
          connection.$queryRaw<T[]>(statement),
      };
      const lifecycle = new TrialLifecycleService(
        {
          ...sql,
          // Do not start or commit a second transaction: the school store owns it.
          transaction: (work) => work(sql),
        },
        {
          verifiedOwner: () =>
            Promise.resolve(
              input.operatorDecisionId
                ? {
                    ...owner,
                    secondTrialDecisionId: input.operatorDecisionId,
                  }
                : owner,
            ),
          policy: source.policy.bind(source),
        },
        new UnconfiguredSchoolPayment(),
        runtime,
        clock,
      );
      await lifecycle.open(scope);
      const account = await readTrialAccount(sql, scope);
      if (!account) throw new Error('TRIAL_OPENING_UNAVAILABLE');
      return { startsAt: account.startsAt, endsAt: account.endsAt };
    },
  };
}
