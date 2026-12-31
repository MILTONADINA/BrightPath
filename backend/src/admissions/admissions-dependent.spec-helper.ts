import type { Type } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  ADMIN,
  SCHOOL,
  TENANT,
} from '../approver-grants/approver-grants.spec-helper';
import { ErrorCode } from '../common/errors/error-codes';
import {
  APPLICATION,
  DECISION,
  OFFER,
  schoolWorld,
} from './admissions-named-publication.spec-helper';
import { command } from './admissions-policy-publication.spec-helper';
import { PublicationKind } from './admissions-policy-publication-input.helper';
import { AdmissionsEvidenceRequestService } from './admissions-evidence-request.service';
import { AdmissionsOfferService } from './admissions-offer.service';
import { AdmissionsExpiryService } from './admissions-expiry.service';
import { AdmissionsCapacityService } from './admissions-capacity.service';
import {
  ADMISSIONS_ACCOMMODATION_STATE,
  UnevaluatedAccommodationState,
} from './admissions-expiry-hold';
import { AdmissionsSchoolScope } from './admissions-school-scope.helper';

// The operations each published policy store feeds, built by the container over
// the publication harness's in-memory store.

export type World = Awaited<ReturnType<typeof schoolWorld>>;

/** A dependent admissions service, built by the container over the same store. */
export async function consumer<T>(service: Type<T>, w: World): Promise<T> {
  const moduleRef = await Test.createTestingModule({
    providers: [
      service,
      { provide: PrismaService, useValue: w.approvers.prisma },
      { provide: AuditService, useValue: w.audit },
      {
        provide: AdmissionsSchoolScope,
        useValue: { assert: () => Promise.resolve() },
      },
      {
        provide: ADMISSIONS_ACCOMMODATION_STATE,
        useClass: UnevaluatedAccommodationState,
      },
    ],
  }).compile();
  return moduleRef.get(service);
}

/** The operation each published store feeds; resolves with what it read. */
export async function dependent(
  kind: PublicationKind,
  w: World,
): Promise<unknown> {
  switch (kind) {
    case 'EVIDENCE_CRITERIA':
      return (
        await consumer(AdmissionsEvidenceRequestService, w)
      ).requestEvidence(
        TENANT,
        APPLICATION,
        {
          organization_id: SCHOOL,
          purpose: 'eligibility',
          intent_id: 'intent-evidence-1',
        },
        ADMIN,
      );
    case 'OFFER_TERMS':
      w.tables.admission_applications[0].state = 'DECIDED';
      return (await consumer(AdmissionsOfferService, w)).issueOffer(
        TENANT,
        DECISION,
        {
          organization_id: SCHOOL,
          terms_version: 'terms-1',
          intent_id: 'intent-offer-1',
          expires_at: '2099-01-01T00:00:00.000Z',
          local_deadline: '2099-01-01',
          base_offer_version: 0,
        },
        ADMIN,
      );
    case 'EXPIRY':
      seedOffer(w);
      return (await consumer(AdmissionsExpiryService, w)).evaluateOfferExpiry(
        TENANT,
        SCHOOL,
        OFFER,
      );
    case 'CAPACITY': {
      seedOffer(w);
      const capacity = command('CAPACITY');
      if (capacity.kind !== 'CAPACITY') throw new Error('fixture kind');
      return (await consumer(AdmissionsCapacityService, w)).reserve(
        TENANT,
        OFFER,
        {
          organization_id: SCHOOL,
          programme_id: capacity.programme_id,
          period_id: capacity.period_id,
          intent_id: 'intent-reserve-1',
        },
        ADMIN,
      );
    }
  }
}

export function seedOffer(w: World) {
  w.tables.admission_offers.push({
    id: OFFER,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    application_id: APPLICATION,
    offer_version: 1,
    offer_state: 'ISSUED',
    expires_at: new Date('2099-01-01T00:00:00.000Z'),
    local_deadline: new Date('2099-01-01T00:00:00.000Z'),
    expired_at: null,
  });
}

export const NOT_CONFIGURED: Record<PublicationKind, ErrorCode> = {
  EVIDENCE_CRITERIA: ErrorCode.ADMISSIONS_POLICY_NOT_CONFIGURED,
  OFFER_TERMS: ErrorCode.ADMISSIONS_POLICY_NOT_CONFIGURED,
  EXPIRY: ErrorCode.ADMISSIONS_POLICY_NOT_CONFIGURED,
  CAPACITY: ErrorCode.ADMISSIONS_CAPACITY_NOT_CONFIGURED,
};
