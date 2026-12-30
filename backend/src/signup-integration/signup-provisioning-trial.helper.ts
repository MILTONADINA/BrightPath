import { Logger, ServiceUnavailableException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { ProvisioningTrial } from '../domain-persistence/tenant-provisioning-trial.port';
import {
  UnconfiguredSchoolPayment,
  type TrialSql,
} from '../tenancy-lifecycle/trial-lifecycle.port';
import { TrialLifecycleService } from '../tenancy-lifecycle/trial-lifecycle.service';
import type { SignupTrialOffers } from './signup-trial-opening.helper';

/**
 * Ledger BM-262: the same trial record sign-up writes, from the same published
 * terms. It writes no tenant_subscription row and creates no paid offer.
 *
 * PROVISIONAL: the one-trial identity is the school, so one owner contact may
 * hold several provisioned schools. PROVISIONAL: with no published terms for the
 * country the school is provisioned without a trial and stays at 402.
 */
export const provisioningTrial =
  (offers: SignupTrialOffers, clock = () => new Date()): ProvisioningTrial =>
  async (tx, { tenantId, organizationId, operatorId }) => {
    const sql: TrialSql = {
      query: <T extends object>(statement: Prisma.Sql) =>
        tx.$queryRaw<T[]>(statement),
    };
    const school = await tx.schools.findFirst({
      where: { tenant_id: tenantId, organization_id: organizationId },
      select: { id: true },
    });
    if (!school) throw new Error('TRIAL_SCOPE_UNAVAILABLE');
    const lifecycle = new TrialLifecycleService(
      // The provisioning transaction is the only transaction.
      { ...sql, transaction: (work) => work(sql) },
      {
        verifiedOwner: () =>
          Promise.resolve({
            subjectId: operatorId,
            emailIdentity: `school:${school.id}`,
          }),
        policy: offers(tx),
      },
      new UnconfiguredSchoolPayment(),
      // Operator provisioning is not the practice-only sign-up ceremony.
      { assertPractice: () => undefined },
      { now: clock },
    );
    try {
      await lifecycle.open({ tenantId, schoolId: school.id });
    } catch (error) {
      // Raised before any write; every other failure rolls provisioning back.
      if (!(error instanceof ServiceUnavailableException)) throw error;
      new Logger('ProvisioningTrial').warn(
        `No published trial terms: tenant ${tenantId} has no trial`,
      );
    }
  };
