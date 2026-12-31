/**
 * INV-TENANCY-099: the admissions policy set-up rows (feature 04 FR-026). No
 * role decides these routes; the school's current naming of the session person
 * does, inside the handler. Each case drives the mounted route.
 */
import { SupabaseGuard } from '../../auth/supabase.guard';
import {
  approvalOf,
  APPROVER,
  AUTHOR,
  publicationHttp,
  valuesOf,
} from '../../admissions-publication-http/publication-http.spec-helper';
import { CapacityPublicationController } from '../../admissions-publication-http/capacity-publication.controller';
import { EvidenceCriteriaPublicationController } from '../../admissions-publication-http/evidence-criteria-publication.controller';
import { ExpiryPolicyPublicationController } from '../../admissions-publication-http/expiry-policy-publication.controller';
import { OfferTermsPublicationController } from '../../admissions-publication-http/offer-terms-publication.controller';
import { sessionOf } from '../../admissions/admissions-named-publication.spec-helper';
import type { PublicationKind } from '../../admissions/admissions-policy-publication-input.helper';
import { ApproverPathSchoolGuard } from '../../approver-grants/approver-path-school.guard';
import {
  ADMIN,
  FOREIGN,
  SCHOOL,
  SIBLING,
} from '../../approver-grants/approver-grants.spec-helper';
import {
  requireGuard,
  requireHandler,
  type Prover,
} from './G3.3.row-kit.spec-helper';

const KINDS = new Map<unknown, PublicationKind>([
  [EvidenceCriteriaPublicationController, 'EVIDENCE_CRITERIA'],
  [OfferTermsPublicationController, 'OFFER_TERMS'],
  [ExpiryPolicyPublicationController, 'EXPIRY'],
  [CapacityPublicationController, 'CAPACITY'],
]);
const RECORD_INTENT = '00000000-0000-4000-8000-000000000001';

interface Attempt {
  actor?: string;
  school?: string;
  over?: Record<string, unknown>;
}

export const proveAdmissionsPolicy: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireGuard(route, ApproverPathSchoolGuard);
  const kind = KINDS.get(route.controller);
  if (!kind) throw new Error(`${route.binding}: unknown policy family`);
  requireHandler(
    route,
    route.controller as typeof CapacityPublicationController,
    'list',
    'record',
    'publish',
  );
  const method = route.handler.name as 'list' | 'record' | 'publish';

  const decide = async (attempt: Attempt = {}): Promise<string> => {
    const http = await publicationHttp();
    try {
      const grantId = await http.w.name(APPROVER, kind);
      await http.w.name(AUTHOR, kind);
      // A fresh sign-in in the other tenant too, so that case is refused for
      // the tenant and not for a missing re-authentication.
      http.w.proofs.push({
        tenant_id: FOREIGN,
        user_id: APPROVER,
        session_id: sessionOf(APPROVER),
        authenticated_at: new Date(),
        method: 'password',
      });
      const record = { intent_id: RECORD_INTENT, ...valuesOf(kind) };
      if (method === 'publish') {
        http.as(AUTHOR);
        await http.record(kind, record).expect(201);
      }
      const school = attempt.school ?? SCHOOL;
      http.as(
        attempt.actor ?? (method === 'record' ? AUTHOR : APPROVER),
        attempt.over,
      );
      const response =
        method === 'list'
          ? await http.list(kind, '', school)
          : method === 'record'
            ? await http.record(kind, record, school)
            : await http.publish(kind, approvalOf(kind, grantId), school);
      const code = (response.body as { code?: string }).code;
      return code
        ? `${response.status} ${code}`
        : `${response.status} published=${http.w.published()}`;
    } finally {
      await http.close();
    }
  };

  const cases: Record<string, Attempt> = {
    positive: {},
    roleWithoutNaming: { actor: ADMIN },
    siblingSchool: { school: SIBLING },
    foreignTenant: { over: { tenant_id: FOREIGN } },
    impersonated: { over: { actorSub: ADMIN } },
  };
  const actual: Record<string, string> = {};
  for (const [name, attempt] of Object.entries(cases))
    actual[name] = await decide(attempt);

  const hidden = '404 RESOURCE.NOT_FOUND';
  const expected = {
    positive: {
      list: '200 published=0',
      record: '201 published=0',
      publish: '201 published=1',
    }[method],
    roleWithoutNaming: '403 APPROVER_NOT_NAMED',
    siblingSchool: hidden,
    foreignTenant: hidden,
    impersonated: method === 'publish' ? '403 APPROVER_NOT_NAMED' : hidden,
  };
  return { actual, expected };
};
