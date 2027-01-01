/**
 * INV-TENANCY-099: the governed LMS record rows (feature 67 FR-013.a to
 * FR-013.c, feature 69 FR-002.a), all decided inside the service from stored
 * grants, driven over the real module.
 * Review file: merge-receipts/verifier-lead-b0101-old-records.json.
 * supervisor ruling 2026-12-23, owner confirms before main
 */
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import * as auditWriter from '../../audit/integrity/audit-legacy-with-fact.helper';
import {
  moduleOver,
  OTHER_TENANT,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
} from '../../auth/role-grants/named-grant-route.spec-helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { LmsGovernedRecordsReadsController } from '../../lms/governed-records/lms-governed-records-reads.controller';
import { LmsGovernedRecordsController } from '../../lms/governed-records/lms-governed-records.controller';
import { LmsGovernedRecordsModule } from '../../lms/governed-records/lms-governed-records.module';
import {
  CASES,
  PUBLISHER,
  school,
  type Case,
} from '../../lms/governed-records/lms-governed-world.spec-helper';
import { requireGuard, type Prover } from './G3.3.row-kit.spec-helper';

interface Attempt {
  tenant?: string;
  school?: string;
  impersonated?: boolean;
  revoked?: boolean;
  own?: boolean;
}

const DRAFTS: Record<string, Case> = {
  draftHold: CASES[0],
  draftPlan: CASES[1],
  draftProof: CASES[2],
};

export const proveLmsGoverned: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  const name = route.handler.name;
  const reading = route.controller === LmsGovernedRecordsReadsController;
  if (!reading && route.controller !== LmsGovernedRecordsController)
    throw new Error(`${route.binding}: the proven handler no longer serves it`);
  const publishing = name === 'publish';
  const BASE = '/lms/governed';
  const of = DRAFTS[name] ?? CASES[0];

  const decide = async (attempt: Attempt = {}) => {
    const audit = jest
      .spyOn(auditWriter, 'writeAuditWithFact')
      .mockResolvedValue(undefined as never);
    const { world, nominate } = school(of);
    const held = world.named(of.capability);
    const named = nominate();
    // The drafter holds the naming too, so only the two-person rule refuses.
    if (attempt.own)
      world.grant({ operations: [`school.named_approver.${of.approver}`] });
    const serve = async (sub: string, as: Attempt = {}) => {
      const app = await moduleOver(world, [LmsGovernedRecordsModule], {
        sub,
        sessionId: 's-1',
        tenant_id: as.tenant ?? TENANT,
        ...(as.impersonated ? { actorSub: PUBLISHER } : {}),
      });
      apps.push(app);
      return request(app.getHttpServer());
    };
    const apps: Array<{ close: () => Promise<void> }> = [];
    try {
      const content = (schoolId: string) => ({
        schoolId,
        intentId: randomUUID(),
        baseVersion: 0,
        action: of.start,
        reason: 'School review',
        ...of.subject,
      });
      let draftId = '';
      if (publishing) {
        const author = await serve(PERSON);
        const made = await author
          .post(`${BASE}/${of.family}/drafts`)
          .send(content(SCHOOL))
          .expect(201);
        draftId = made.body.id;
      }
      const before = world.rows('lms_governed_records').length;
      if (attempt.revoked) {
        const row = publishing ? named : held;
        world.rows('access_grant_revocations').push({
          tenant_id: row.tenant_id,
          organization_id: row.organization_id,
          grant_id: row.id,
        });
      }
      const at = attempt.school ?? SCHOOL;
      const caller = await serve(
        publishing && !attempt.own ? PUBLISHER : PERSON,
        attempt,
      );
      const url = `${BASE}/${of.family}`;
      const response = await (reading
        ? caller.get(`${url}/${name}?schoolId=${at}`)
        : publishing
          ? caller
              .post(`${url}/drafts/${draftId}/publication`)
              .send({ schoolId: at, intentId: randomUUID(), version: 1 })
          : caller.post(`${url}/drafts`).send(content(at)));
      const answer =
        response.status < 300
          ? 'ADMIT'
          : [response.status, (response.body as { code?: string }).code]
              .filter(Boolean)
              .join(' ');
      const effects = world.rows('lms_governed_records').length - before;
      return `${answer} effects=${effects}`;
    } finally {
      for (const app of apps) await app.close();
      audit.mockRestore();
    }
  };

  const cases: Record<string, Attempt> = {
    positive: {},
    siblingSchool: { school: SIBLING },
    foreignTenant: { tenant: OTHER_TENANT },
    impersonated: { impersonated: true },
    afterRevocation: { revoked: true },
    ...(publishing ? { ownDraft: { own: true } } : {}),
  };
  const actual: Record<string, string> = {};
  for (const [label, attempt] of Object.entries(cases))
    actual[label] = await decide(attempt);
  const denied = (code: string) => `403 ${code} effects=0`;
  const refused = denied(
    publishing
      ? 'LMS.GOVERNED.APPROVER_NOT_NAMED'
      : 'LMS.GOVERNED.DRAFTER_NOT_AUTHORISED',
  );
  return {
    actual,
    expected: {
      positive: `ADMIT effects=${reading ? 0 : 1}`,
      siblingSchool: refused,
      foreignTenant: '404 effects=0',
      impersonated: denied('LMS.GOVERNED.SUPPORT_SESSION'),
      afterRevocation: refused,
      ...(publishing
        ? { ownDraft: denied('LMS.GOVERNED.SELF_APPROVAL_DENIED') }
        : {}),
    },
  };
};
