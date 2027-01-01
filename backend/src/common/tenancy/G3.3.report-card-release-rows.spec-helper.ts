/**
 * INV-TENANCY-099: the report card release rows (feature 31 US-31.8). The real
 * guard decides, over the module's in-memory school.
 */
import type { ExecutionContext } from '@nestjs/common';
import { ReportCardReleaseGuard } from '../../record-boundaries/report-cards/release/report-card-release.guard';
import {
  DRAFTER,
  ELSEWHERE,
  LABEL_ONLY,
  OTHER_SCHOOL,
  SECTION,
  TENANT,
  TERM,
  u,
  world,
} from '../../record-boundaries/report-cards/release/report-card-release.spec-helper';
import {
  fromModule,
  outcome,
  requireGuard,
  type Prover,
} from './G3.3.row-kit.spec-helper';

interface Attempt {
  actor?: string;
  tenant?: string;
  /** The run named is at a school the caller does not hold. */
  runElsewhere?: boolean;
  support?: boolean;
  noFactor?: boolean;
  revoked?: boolean;
}

export const proveReportCardRelease: Prover = async (route) => {
  requireGuard(route, ReportCardReleaseGuard);
  const decide = async (attempt: Attempt = {}): Promise<string> => {
    const w = world();
    const actor = attempt.actor ?? DRAFTER;
    if (attempt.noFactor) w.elevated.delete(actor);
    if (attempt.revoked) for (const grant of w.grants) w.revoked.add(grant.id);
    if (attempt.runElsewhere)
      w.issues.forEach((i) => (i.organization_id = OTHER_SCHOOL));
    const guard = await fromModule(ReportCardReleaseGuard, w.db);
    const request = {
      user: {
        sub: actor,
        sessionId: 's',
        tenant_id: attempt.tenant ?? TENANT,
        ...(attempt.support ? { actorSub: u(99) } : {}),
      },
      body: { term_id: TERM, class_section_id: SECTION },
    };
    const context = {
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
    return outcome(() => guard.canActivate(context));
  };
  return {
    actual: {
      holder: await decide(),
      labelOnly: await decide({ actor: LABEL_ONLY }),
      otherSchool: await decide({ runElsewhere: true }),
      grantElsewhere: await decide({ actor: ELSEWHERE }),
      otherTenant: await decide({ tenant: u(9) }),
      support: await decide({ support: true }),
      noFactor: await decide({ noFactor: true }),
      revoked: await decide({ revoked: true }),
    },
    expected: {
      holder: 'ADMIT',
      labelOnly: '403',
      otherSchool: '404',
      grantElsewhere: '404',
      otherTenant: '403',
      support: '403',
      noFactor: '403 SECURITY.STEP_UP.REQUIRED',
      revoked: '403',
    },
  };
};
