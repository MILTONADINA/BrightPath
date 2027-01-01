/** INV-TENANCY-099: a list that only the school-named person reads. */
import {
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  world,
} from '../../approver-grants/approver-grants.spec-helper';
import { approverOperation } from '../../approver-grants/approver-families';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { ConductSafetyAssignmentReadController } from '../../disciplinary/conduct/conduct-safety-assignment-read.controller';
import { ConductSafetyAssignmentReadService } from '../../disciplinary/conduct/conduct-safety-assignment-read.service';
import { asPrisma } from '../testing/prisma-double.spec-helper';
import { outcome, requireGuard, type Prover } from './G3.3.row-kit.spec-helper';

interface Attempt {
  tenant?: string;
  school?: string;
  unnamed?: boolean;
  revoked?: boolean;
}

export const proveNamedSafetyRead: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  if (route.controller !== ConductSafetyAssignmentReadController)
    throw new Error(`${route.binding}: not the safety assignment list`);
  const decide = (attempt: Attempt = {}) => {
    const w = world();
    const school = attempt.school ?? SCHOOL;
    if (!attempt.unnamed) {
      const nomination = w.nominated({
        operations: [approverOperation('conduct.safety_appointments')],
      });
      if (attempt.revoked)
        w.db.access_grant_revocations.rows.push({
          tenant_id: TENANT,
          organization_id: SCHOOL,
          grant_id: nomination.id,
        });
    }
    let read = '';
    Object.assign(w.db, {
      conduct_policy_versions: { findFirst: () => Promise.resolve(null) },
      conduct_safety_assignments: {
        findMany: ({ where }: { where: Record<string, string> }) => {
          read = `${where.tenant_id} ${where.organization_id}`;
          return Promise.resolve([]);
        },
      },
    });
    const tenant = attempt.tenant ?? TENANT;
    const req = { user: { sub: PERSON, tenant_id: tenant } };
    const prisma = asPrisma(w.db);
    const controller = new ConductSafetyAssignmentReadController(
      new ConductSafetyAssignmentReadService(
        prisma,
        new NamedApproverService(prisma, req as never),
      ),
    );
    return outcome(
      () => controller.list(school, {} as never, req as never),
      () => `ADMIT ${read}`,
    );
  };
  return {
    actual: {
      named: await decide(),
      sibling: await decide({ school: SIBLING }),
      otherTenant: await decide({ tenant: 'another-tenant' }),
      unnamed: await decide({ unnamed: true }),
      revoked: await decide({ revoked: true }),
    },
    expected: {
      named: `ADMIT ${TENANT} ${SCHOOL}`,
      sibling: '403',
      otherTenant: '403',
      unnamed: '403',
      revoked: '403',
    },
  };
};
