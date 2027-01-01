import { createHash } from 'node:crypto';
import { TertiaryAdmissionDecisionService } from './tertiary-admission-decision.service';
import { TertiaryAdmissionService } from './tertiary-admission.service';
import { TertiaryEquivalencyService } from './tertiary-equivalency.service';
import { TertiaryOfferResponseService } from './tertiary-offer-response.service';
import { seedLearner } from './programme-enrolment.spec-helper';
import { shapeWorld } from './tertiary-shape.spec-helper';
import { SCHOOL } from './tertiary.spec-helper';

/** Shared fixture of the admission and equivalency response-shape specs. */
export const SHAPE_NOW = new Date('2026-06-15T10:00:00Z');
export const SHAPE_CERT = createHash('sha256')
  .update('certificate-bytes')
  .digest('hex');

export function admissionShapeWorld(applicantUserId?: string) {
  const w = shapeWorld();
  const programme = w.seedPolicy('programme');
  w.seedPolicy('qualification');
  const offering = w.seedOffering();
  const args = [w.prisma, w.audit as never] as const;
  const applicant = seedLearner(w, 1);
  const admission = new TertiaryAdmissionService(...args);
  const submit = () =>
    admission.submit(w.actor, {
      organization_id: SCHOOL,
      offering_id: offering.id,
      applicant_ref: applicant,
      applicant_user_id: applicantUserId,
      evidence: [
        {
          evidence_id: 'ev-1',
          kind: 'certificate',
          sha256: SHAPE_CERT,
          fields: { credential_type: 'certificate', national_id: 'SECRET' },
        },
      ],
      intent_id: 'intent-app-submit-1',
    });
  return {
    w,
    applicant,
    programme,
    admission,
    submit,
    decisions: new TertiaryAdmissionDecisionService(...args),
    offers: new TertiaryOfferResponseService(...args),
    equivalency: new TertiaryEquivalencyService(...args),
  };
}
