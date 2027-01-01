/**
 * INV-TENANCY-099: the conduct authority rows (feature 60 FR-022 to FR-026),
 * decided by the school-named approver check the services run.
 */
import { SupabaseGuard } from '../../auth/supabase.guard';
import {
  ACTOR,
  prepare,
  RECIPIENT,
  SCHOOL,
  TENANT,
  uid,
  type Kind,
} from './conduct-authority-db.spec-helper';
import { ConductAuthorityReadController } from './conduct-authority-read.controller';
import { ConductAuthorityReadService } from './conduct-authority-read.service';
import { ConductAuthorityController } from './conduct-authority.controller';
import { ConductPurposeGrantService } from './conduct-purpose-grant.service';
import { ConductSafetyAssignmentReadController } from './conduct-safety-assignment-read.controller';
import { ConductSafetyAssignmentReadService } from './conduct-safety-assignment-read.service';
import { ConductSafetyAssignmentController } from './conduct-safety-assignment.controller';
import { ConductSafetyAssignmentService } from './conduct-safety-assignment.service';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import {
  outcome,
  requireGuard,
  type Prover,
} from '../../common/tenancy/G3.3.row-kit.spec-helper';

const SIBLING = uid(30);
const OTHER_TENANT = uid(31);

interface Attempt {
  school?: string;
  tenant?: string;
  impersonated?: boolean;
  revoked?: boolean;
}

/** Handler name to the ceremony the world is prepared for. */
const KINDS: Record<string, Kind> = {
  issuePurpose: 'purpose.issue',
  renewPurpose: 'purpose.renew',
  withdrawPurpose: 'purpose.withdraw',
  appoint: 'safety.appoint',
  revoke: 'safety.revoke',
  reinstate: 'safety.reinstate',
};
const READS = ['purposeGrants', 'candidates', 'list'];

export const proveConductAuthority: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  const name = route.handler.name;
  const kind = KINDS[name];
  if (!kind && !READS.includes(name)) throw new Error(`unknown ${name}`);

  const decide = async (attempt: Attempt = {}) => {
    const w = prepare(kind ?? 'purpose.issue');
    if (attempt.revoked) w.db.tables.access_grants = [];
    const school = attempt.school ?? SCHOOL;
    const request = {
      user: {
        sub: ACTOR,
        tenant_id: attempt.tenant ?? TENANT,
        ...(attempt.impersonated ? { actorSub: RECIPIENT } : {}),
      },
    } as never;
    const answer = await outcome(async () => {
      const client = w.db.client();
      // Request-scoped in the application: the caller's own request.
      const approvers = new NamedApproverService(client, request);
      if (name === 'purposeGrants' || name === 'candidates') {
        const read = new ConductAuthorityReadController(
          new ConductAuthorityReadService(client, approvers),
        );
        return read[name](school, {}, request);
      }
      if (name === 'list') {
        return new ConductSafetyAssignmentReadController(
          new ConductSafetyAssignmentReadService(client, approvers),
        ).list(school, {}, request);
      }
      const body = {
        ...w.input,
        organization_id: school,
        principal_id: RECIPIENT,
        partition: 'witness',
        capability: 'conduct_safety_authority',
        expires_at: new Date(Date.now() + 86_400_000).toISOString(),
      } as never;
      const purposes = new ConductAuthorityController(
        client,
        new ConductPurposeGrantService(client, approvers),
      );
      const assignments = new ConductSafetyAssignmentController(
        client,
        new ConductSafetyAssignmentService(client, approvers),
      );
      const id = uid(20);
      if (name === 'issuePurpose') return purposes.issuePurpose();
      if (name === 'renewPurpose') return purposes.renewPurpose();
      if (name === 'withdrawPurpose')
        return purposes.withdrawPurpose(request, id, body);
      if (name === 'appoint') return assignments.appoint(request, body);
      if (name === 'revoke') return assignments.revoke(request, id, body);
      return assignments.reinstate(request, id, body);
    });
    return `${answer} effects=${w.db.rows('conduct_authority_events').length}`;
  };
  const cases: Record<string, Attempt> = {
    positive: {},
    siblingSchool: { school: SIBLING },
    foreignTenant: { tenant: OTHER_TENANT },
    impersonated: { impersonated: true },
    afterRevocation: { revoked: true },
  };
  const actual: Record<string, string> = {};
  for (const [label, attempt] of Object.entries(cases))
    actual[label] = await decide(attempt);
  const effects = kind ? 1 : 0;
  // FR-028: one person alone gives no access, whoever asks.
  if (name === 'issuePurpose' || name === 'renewPurpose')
    return {
      actual,
      expected: Object.fromEntries(
        Object.keys(cases).map((label) => [label, '403 effects=0']),
      ),
    };
  const refused = (status: number) => `${status} effects=0`;
  // A ceremony answers a school it cannot resolve as not found (FR-022);
  // a read refuses it.
  const elsewhere =
    name === 'appoint'
      ? '404 ACCESS.GRANT.NOT_FOUND effects=0'
      : refused(kind ? 404 : 403);
  return {
    actual,
    expected: {
      positive: `ADMIT effects=${effects}`,
      siblingSchool: elsewhere,
      foreignTenant: elsewhere,
      impersonated: refused(403),
      afterRevocation: refused(403),
    },
  };
};
