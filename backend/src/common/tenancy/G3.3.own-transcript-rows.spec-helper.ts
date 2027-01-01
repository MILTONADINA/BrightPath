/**
 * INV-TENANCY-099 / feature 90 FR-030: the own transcript is the record the
 * caller's account is named on, and no other. No accepted review on file;
 * ledger BM-402.
 */
import {
  OTHER_TENANT,
  PERSON,
  TENANT,
} from '../../auth/role-grants/named-grant-route.spec-helper';
import type { PrismaService } from '../../prisma/prisma.service';
import { TertiaryTranscriptController } from '../../university/tertiary-transcript.controller';
import { TertiaryTranscriptService } from '../../university/tertiary-transcript.service';
import type { UniversityRegistrationGrantGate } from '../../university/university-registration-grant.helper';
import {
  outcome,
  requireHandler,
  SESSION_ID,
  type Prover,
} from './G3.3.row-kit.spec-helper';

const LEARNER = 'b0000000-0000-4000-8000-00000000000b';

export const proveOwnTranscript: Prover = async (route) => {
  requireHandler(route, TertiaryTranscriptController, 'own');
  let linked = true;
  const db = {
    students: {
      findFirst: ({ where }: { where: Record<string, unknown> }) =>
        Promise.resolve(
          linked && where.tenant_id === TENANT && where.profile_id === PERSON
            ? { id: LEARNER, organization_id: 'school' }
            : where.id === LEARNER
              ? { id: LEARNER, admission_number: 'A1', first_name: 'L' }
              : null,
        ),
    },
    tertiary_achievement_evidence: { findMany: () => Promise.resolve([]) },
    tertiary_semester_links: { findMany: () => Promise.resolve([]) },
    $transaction: (run: (tx: unknown) => unknown) => run(db),
  };
  const service = new TertiaryTranscriptService(
    db as unknown as PrismaService,
    {} as UniversityRegistrationGrantGate,
  );
  const decide = (
    over: { tenantId?: string; userId?: string; impersonated?: boolean } = {},
  ) =>
    outcome(() =>
      service.own({
        tenantId: over.tenantId ?? TENANT,
        userId: over.userId ?? PERSON,
        sessionId: SESSION_ID,
        impersonated: over.impersonated,
      } as Parameters<TertiaryTranscriptService['own']>[0]),
    );
  const actual: Record<string, string> = {
    positive: await decide(),
    foreignTenant: await decide({ tenantId: OTHER_TENANT }),
    other: await decide({ userId: LEARNER }),
    impersonated: await decide({ impersonated: true }),
  };
  linked = false;
  actual.afterUnlink = await decide();
  return {
    actual,
    expected: {
      positive: 'ADMIT',
      foreignTenant: '404',
      other: '404',
      impersonated: '403',
      afterUnlink: '404',
    },
  };
};
