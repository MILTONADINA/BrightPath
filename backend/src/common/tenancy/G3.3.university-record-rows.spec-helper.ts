/**
 * INV-TENANCY-099: the university record routes (J150, J151, J155, J156),
 * decided by UniversityRecordsGuard and read again by the service. Each row
 * drives the real route of the binding.
 * Review file: no accepted review on file; ledger BM-402.
 * supervisor ruling 2026-12-23, owner confirms before main
 */
import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import request from 'supertest';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { UniversityRecordsGuard } from '../../university/records/records.guard';
import {
  appOf,
  APPROVER,
  DRAFTER,
  nomination,
  OTHER_TENANT,
  SCHOOL,
  SIBLING,
  world,
  type World,
} from '../../university/records/records.world.spec-helper';
import { requireGuard, type Prover } from './G3.3.row-kit.spec-helper';

const FAMILY = 'delivery_provider';
const ROOT = '/university/records';

interface Attempt {
  tenant?: string;
  school?: string;
  support?: boolean;
  revoked?: boolean;
}

const body = (more: object) => ({
  family: FAMILY,
  organization_id: SCHOOL,
  intent_id: randomUUID(),
  ...more,
});

export const proveUniversityRecord: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireGuard(route, UniversityRecordsGuard);
  const handler = route.handler.name;

  const decide = async (attempt: Attempt = {}) => {
    const w: World = world();
    for (const person of [DRAFTER, APPROVER])
      w.prisma.access_grants.rows.push(nomination(person, FAMILY));
    const app = await appOf(w);
    const server = () => request(app.getHttpServer() as Server);
    const post = (path: string, sent: object) =>
      server()
        .post(`${ROOT}${path}`)
        .set('X-Idempotency-Key', randomUUID())
        .send(sent);
    try {
      // What a decision needs: a draft, and for a withdrawal a record.
      let draft = { id: randomUUID(), draft_digest: 'a'.repeat(64) };
      let record = randomUUID() as string;
      if (['publish', 'end', 'withdraw'].includes(handler)) {
        const made = await post(
          '/drafts',
          body({
            source_document_ref: 'Minute',
            source_document_date: '2026-11-02',
            provider_code: 'P-1',
            admitted_from: '2026-01-01',
          }),
        ).expect(201);
        draft = (made.body as { data: typeof draft }).data;
      }
      w.who.sub = APPROVER;
      if (handler === 'withdraw') {
        await post(
          `/drafts/${draft.id}/publications`,
          body({ draft_digest: draft.draft_digest }),
        ).expect(201);
        record = String(w.prisma.tertiary_delivery_providers.rows[0].id);
      }
      w.who.tenant = attempt.tenant ?? w.who.tenant;
      w.who.support = attempt.support ?? false;
      if (attempt.revoked) w.prisma.access_grants.rows.splice(2);
      const school = attempt.school ?? SCHOOL;
      const query = `family=${FAMILY}&organization_id=${school}`;
      const calls: Record<string, () => request.Test> = {
        schools: () => server().get(`${ROOT}/schools`),
        pickList: () => server().get(`${ROOT}/choices?${query}&kind=courses`),
        pending: () => server().get(`${ROOT}/drafts?${query}`),
        list: () => server().get(`${ROOT}?${query}`),
        draft: () =>
          post(
            '/drafts',
            body({
              organization_id: school,
              source_document_ref: 'Minute',
              source_document_date: '2026-11-02',
              provider_code: 'P-2',
              admitted_from: '2026-01-01',
            }),
          ),
        publish: () =>
          post(
            `/drafts/${draft.id}/publications`,
            body({
              organization_id: school,
              draft_digest: draft.draft_digest,
            }),
          ),
        end: () =>
          post(
            `/drafts/${draft.id}/endings`,
            body({
              organization_id: school,
              draft_digest: draft.draft_digest,
              outcome: 'rejected',
              reason: 'No',
            }),
          ),
        withdraw: () =>
          post(
            `/${record}/withdrawals`,
            body({ organization_id: school, reason: 'No' }),
          ),
      };
      const answer = await calls[handler]();
      return answer.status < 300 ? 'ADMIT' : String(answer.status);
    } finally {
      await app.close();
    }
  };

  // The school list names no school: a sibling cannot be asked for.
  const cases: Record<string, Attempt> = {
    positive: {},
    foreignTenant: { tenant: OTHER_TENANT },
    impersonated: { support: true },
    afterRevocation: { revoked: true },
    ...(handler === 'schools' ? {} : { siblingSchool: { school: SIBLING } }),
  };
  const actual: Record<string, string> = {};
  const expected: Record<string, string> = {};
  for (const [name, attempt] of Object.entries(cases)) {
    actual[name] = await decide(attempt);
    expected[name] = name === 'positive' ? 'ADMIT' : '403';
  }
  return { actual, expected };
};
