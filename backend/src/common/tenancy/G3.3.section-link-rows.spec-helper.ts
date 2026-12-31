/**
 * INV-TENANCY-099: the cohort-to-section link publication, end and list rows, all
 * decided inside the service (the drafting row is a capability-guard row).
 */
import { randomUUID } from 'node:crypto';
import {
  ADMIN,
  FOREIGN,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  world,
} from '../../approver-grants/approver-grants.spec-helper';
import { approverOperation } from '../../approver-grants/approver-families';
import { ApproverPathSchoolGuard } from '../../approver-grants/approver-path-school.guard';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { CohortSectionLinkController } from '../../enrolment-read/cohort-section-link.controller';
import { CohortSectionLinkEndController } from '../../enrolment-read/cohort-section-link-end.controller';
import { CohortSectionLinkEndService } from '../../enrolment-read/cohort-section-link-end.service';
import { CohortSectionLinkService } from '../../enrolment-read/cohort-section-link.service';
import { CohortSectionOptionsService } from '../../enrolment-read/cohort-section-options.service';
import {
  outcome,
  requireGuard,
  requireHandler,
  type Prover,
} from './G3.3.row-kit.spec-helper';

interface Attempt {
  tenant?: string;
  school?: string;
  impersonated?: boolean;
  revoked?: boolean;
  own?: boolean;
}

type Row = Record<string, unknown>;

/** The link table, answering the service's equality and keyset filters. */
function links(rows: Row[]) {
  const hit = (where: Row) =>
    rows.filter((row) =>
      Object.entries(where).every(([name, value]) =>
        typeof value === 'object' && value !== null
          ? String(row[name]) > String((value as { gt: string }).gt)
          : row[name] === value,
      ),
    );
  return {
    findFirst: ({ where }: { where: Row }) =>
      Promise.resolve(hit(where)[0] ?? null),
    findFirstOrThrow: ({ where }: { where: Row }) =>
      Promise.resolve(hit(where)[0]),
    findMany: ({ where }: { where: Row }) => Promise.resolve(hit(where)),
    updateMany: ({ where, data }: { where: Row; data: Row }) => {
      const found = hit(where);
      for (const row of found) Object.assign(row, data);
      return Promise.resolve({ count: found.length });
    },
    update: ({ where, data }: { where: Row; data: Row }) => {
      const [row] = hit(where);
      Object.assign(row, data);
      return Promise.resolve(row);
    },
  };
}

export const proveSectionLink: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireGuard(route, ApproverPathSchoolGuard);
  const ending = route.controller === CohortSectionLinkEndController;
  if (ending) requireHandler(route, CohortSectionLinkEndController, 'end');
  else requireHandler(route, CohortSectionLinkController, 'publish', 'list');
  const publishing = route.handler.name === 'publish';
  const writing = publishing || ending;
  const decide = async (attempt: Attempt = {}) => {
    const w = world();
    const school = attempt.school ?? SCHOOL;
    // The named approver publishes and ends; the seeded administrator holds the
    // enrolment capability and lists.
    const caller = writing ? PERSON : ADMIN;
    const nomination = w.nominated({
      operations: [approverOperation('cohort_section_link')],
    });
    // At another school the draft and the membership exist, so only the
    // school's own approver and grant checks are left to refuse.
    if (school !== SCHOOL)
      w.db.user_roles.rows.push({
        id: randomUUID(),
        user_id: PERSON,
        tenant_id: TENANT,
        organization_id: school,
      });
    if (attempt.revoked)
      w.db.access_grant_revocations.rows.push({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        grant_id: writing ? nomination.id : w.db.access_grants.rows[0].id,
      });
    const rows: Row[] = [
      {
        id: randomUUID(),
        tenant_id: TENANT,
        organization_id: school,
        cohort_version_id: randomUUID(),
        class_section_id: randomUUID(),
        status: ending ? 'published' : 'draft',
        drafted_by: attempt.own ? PERSON : ADMIN,
      },
    ];
    // The list also reads the names; none are needed to decide authority.
    const noNames = { findMany: () => Promise.resolve([]) };
    Object.assign(w.db, {
      cohort_section_link_versions: links(rows),
      academic_cohort_versions: noNames,
      class_sections: noNames,
    });
    const req = {
      user: {
        sub: caller,
        tenant_id: attempt.tenant ?? TENANT,
        ...(attempt.impersonated ? { actorSub: ADMIN } : {}),
      },
    };
    const controller = new CohortSectionLinkController(
      new CohortSectionLinkService(
        w.prisma,
        new NamedApproverService(w.prisma, req),
      ),
      new CohortSectionOptionsService(w.prisma),
    );
    const endController = new CohortSectionLinkEndController(
      new CohortSectionLinkEndService(
        w.prisma,
        new NamedApproverService(w.prisma, req),
      ),
    );
    const answer = await outcome(() =>
      ending
        ? endController.end(
            school,
            String(rows[0].id),
            { intent_id: randomUUID(), reason: 'wrong section' },
            req,
          )
        : publishing
          ? controller.publish(
              school,
              String(rows[0].id),
              { intent_id: randomUUID() },
              req,
            )
          : controller.list(school, {}, req),
    );
    const done = ending ? 'superseded' : 'published';
    const effects = rows.filter((row) => row.status === done).length;
    return `${answer} effects=${effects}`;
  };
  const cases: Record<string, Attempt> = {
    positive: {},
    siblingSchool: { school: SIBLING },
    foreignTenant: { tenant: FOREIGN },
    impersonated: { impersonated: true },
    afterRevocation: { revoked: true },
    ...(publishing ? { ownDraft: { own: true } } : {}),
  };
  const actual: Record<string, string> = {};
  for (const [name, attempt] of Object.entries(cases))
    actual[name] = await decide(attempt);
  return {
    actual,
    expected: {
      positive: `ADMIT effects=${writing ? 1 : 0}`,
      siblingSchool: '403 effects=0',
      foreignTenant: '403 effects=0',
      impersonated: '403 effects=0',
      afterRevocation: '403 effects=0',
      ...(publishing
        ? // Second person required.
          { ownDraft: '409 effects=0' }
        : {}),
    },
  };
};
