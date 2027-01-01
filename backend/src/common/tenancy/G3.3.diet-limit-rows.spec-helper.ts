/**
 * INV-TENANCY-099: the guardian diet-limit rows (feature 06 FR-014). No role or
 * capability decides these routes; the caller's guardian link for the learner
 * does, inside the handler. The guard half is the real BFF intake and
 * SupabaseGuard (controlAuthorityMatrix 'SESSION'), which refuses
 * impersonation; the handler half runs the real controller over a store that
 * applies the where the backend sends.
 */
import { randomUUID } from 'node:crypto';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { BoardingDietLimitsController } from '../../boarding/boarding-diet-limits.controller';
import {
  dietDb,
  FATHER,
  LEARNER,
  MOTHER,
  NO_CUSTODY,
  OTHER_SCHOOL,
  OTHER_TENANT,
  SCHOOL,
  SIBLING_GUARDIAN,
  STAFF,
  TENANT,
} from '../../boarding/boarding-diet-limits.spec-helper';
import { controlAuthorityMatrix } from '../testing/control-authority-matrix.spec-helper';
import {
  fromModule,
  outcome,
  requireGuard,
  requireHandler,
  type Prover,
} from './G3.3.row-kit.spec-helper';

interface Attempt {
  actor?: string;
  tenant?: string;
  /** The learner has moved to another school of the tenant. */
  moved?: boolean;
  /** The caller's guardian link has been removed. */
  revoked?: boolean;
}

export const proveDietLimit: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireHandler(
    route,
    BoardingDietLimitsController,
    'declare',
    'learners',
    'list',
    'withdraw',
  );
  const method = route.handler.name;

  const decide = async (attempt: Attempt = {}): Promise<string> => {
    const db = dietDb();
    const controller = await fromModule(
      BoardingDietLimitsController,
      db.prisma,
    );
    const as = (sub: string, tenant_id = TENANT) =>
      ({ user: { sub, tenant_id } }) as never;
    const declaration = () => ({
      intent_id: randomUUID(),
      learner_id: LEARNER,
      diet_limit: 'no peanuts',
    });
    const actor = attempt.actor ?? MOTHER;
    // The picker's one query, answered from the guardian links.
    if (method === 'learners')
      Object.assign(db.prisma.students, {
        findMany: () =>
          Promise.resolve(
            db.students.filter((student) =>
              db.links.some(
                (link) =>
                  link.student_id === student.id &&
                  link.tenant_id === student.tenant_id &&
                  (link.guardians as { user_id: string }).user_id === actor,
              ),
            ),
          ),
      });
    // The read and the withdrawal act on a declaration the mother made first.
    const made =
      method === 'declare' || method === 'learners'
        ? null
        : await controller.declare(declaration(), as(MOTHER));
    if (attempt.moved)
      for (const student of db.students)
        if (student.id === LEARNER) student.organization_id = OTHER_SCHOOL;
    if (attempt.revoked)
      db.links.splice(
        db.links.findIndex(
          (link) =>
            (link.guardians as { user_id: string }).user_id === actor &&
            link.student_id === LEARNER,
        ),
        1,
      );
    const request = as(actor, attempt.tenant);
    let seen = '';
    const answer = await outcome(
      async () => {
        if (method === 'declare')
          await controller.declare(declaration(), request);
        else if (method === 'learners') {
          const page = await controller.learners({}, request);
          seen = ` seen=${page.data.filter((row) => row.id === LEARNER).length}`;
        } else if (method === 'list') {
          const page = await controller.list({ learner_id: LEARNER }, request);
          seen = ` seen=${page.total}`;
        } else
          await controller.withdraw(
            String(made?.id),
            { intent_id: randomUUID() },
            request,
          );
      },
      () => `ADMIT${seen}`,
    );
    if (method === 'list' || method === 'learners') return answer;
    if (method === 'withdraw')
      return `${answer} withdrawn=${db.limits.filter((row) => row.withdrawn_at).length}`;
    const at = db.limits.map((row) =>
      row.organization_id === SCHOOL ? 'own' : 'moved',
    );
    return `${answer} written=${at.join(',') || 'none'}`;
  };

  const cases: Record<string, Attempt> = {
    positive: {},
    siblingSchool: { moved: true },
    foreignTenant: { tenant: OTHER_TENANT },
    otherFamily: { actor: SIBLING_GUARDIAN },
    roleWithoutLink: { actor: STAFF },
    noCustody: { actor: NO_CUSTODY },
    afterRevocation: { revoked: true },
    ...(method === 'withdraw' ? { otherGuardian: { actor: FATHER } } : {}),
  };
  const actual: Record<string, string> = {};
  for (const [name, attempt] of Object.entries(cases))
    actual[name] = await decide(attempt);

  const nothing = {
    declare: '404 written=none',
    list: '404',
    withdraw: '404 withdrawn=0',
  }[method as 'declare' | 'list' | 'withdraw'];
  let expected: Record<string, string> = {
    positive: {
      declare: 'ADMIT written=own',
      list: 'ADMIT seen=1',
      withdraw: 'ADMIT withdrawn=1',
    }[method as 'declare' | 'list' | 'withdraw'],
    // A declaration goes to the learner's current school (DL-1), and one made
    // to another school is neither read (DL-4) nor withdrawn.
    siblingSchool: {
      declare: 'ADMIT written=moved',
      list: 'ADMIT seen=0',
      withdraw: nothing,
    }[method as 'declare' | 'list' | 'withdraw'],
    foreignTenant: nothing,
    otherFamily: nothing,
    roleWithoutLink: nothing,
    noCustody: nothing,
    afterRevocation: nothing,
    ...(method === 'withdraw' ? { otherGuardian: '403 withdrawn=0' } : {}),
  };

  // The picker answers a page, never a refusal: the learner is on it or not.
  if (method === 'learners')
    expected = Object.fromEntries(
      Object.keys(cases).map((name) => [
        name,
        ['positive', 'siblingSchool'].includes(name)
          ? 'ADMIT seen=1'
          : 'ADMIT seen=0',
      ]),
    );

  const session = await controlAuthorityMatrix(route, 'SESSION');
  for (const [name, answer] of Object.entries(session))
    actual[`guard.${name}`] = answer;
  Object.assign(expected, {
    'guard.positive': 'ADMIT',
    'guard.sibling': 'ADMIT',
    'guard.foreignTenant': '401',
    'guard.impersonated': '401',
    'guard.beforeRevocation': 'ADMIT',
    'guard.afterRevocation': '401',
  });
  return { actual, expected };
};
