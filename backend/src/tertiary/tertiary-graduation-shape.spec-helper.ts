import { createHmac } from 'node:crypto';
import { TertiaryCertificateService } from './tertiary-certificate.service';
import type { IssuerStatus } from './tertiary-graduation-rules.helper';
import type {
  TertiaryInvitationDispatcher,
  TertiaryInvitationMessage,
  TertiaryIssuerSigner,
} from './tertiary-ports';
import { shapeWorld } from './tertiary-shape.spec-helper';
import { ACTOR, SCHOOL, TENANT } from './tertiary.spec-helper';

/**
 * Shared fixture of the ceremony, certificate, verification and invitation
 * response-shape specs: one school with an award policy, an alumni-invitation
 * policy and one recorded award, plus test-only issuer and dispatcher ports.
 */
export const GRADUATION_NOW = new Date('2026-06-15T10:00:00Z');
export const CEREMONY_START = new Date('2026-07-01T09:00:00Z');
export const CEREMONY_END = new Date('2026-07-01T13:00:00Z');

export class ShapeSigner implements TertiaryIssuerSigner {
  status: IssuerStatus = 'valid';
  issuerRef() {
    return Promise.resolve('issuer-ref-1');
  }
  sign(digest: string) {
    return Promise.resolve(
      createHmac('sha256', 'test-only-issuer-material')
        .update(digest)
        .digest('hex'),
    );
  }
  assess() {
    return Promise.resolve(this.status);
  }
}

export class ShapeDispatcher implements TertiaryInvitationDispatcher {
  sent: TertiaryInvitationMessage[] = [];
  send(message: TertiaryInvitationMessage) {
    this.sent.push(message);
    return Promise.resolve();
  }
}

export function graduationShapeWorld() {
  const w = shapeWorld();
  w.seedPolicies(['award', 'alumni_invitation']);
  const classification = w.db.seed('tertiary_award_classifications', {
    tenant_id: TENANT,
    organization_id: SCHOOL,
    learner_ref: 'learner-1',
    award_ref: 'BSC-1',
    policy_version_id: 'p',
    scale_version: 'scale-v3',
    rounding_version: 'round-v2',
    repeat_treatment: 'latest',
    final_score: '70.0',
    class_code: 'MERIT',
    provenance: [],
    computed_by: ACTOR,
    intent_id: 'intent-class-1',
  });
  const award = w.db.seed('tertiary_awards', {
    tenant_id: TENANT,
    organization_id: SCHOOL,
    classification_id: classification.id,
    learner_ref: 'learner-1',
    award_ref: 'BSC-1',
    audience: 'class-2026',
    version_no: 1,
    awarded_on: new Date('2026-06-10T00:00:00Z'),
    awarded_at: new Date('2026-06-10T08:00:00Z'),
    supersedes_id: null,
    recorded_by: ACTOR,
    intent_id: 'intent-award-1',
  }) as { id: string };
  const args = [w.prisma, w.audit as never] as const;
  const signer = new ShapeSigner();
  const certificates = new TertiaryCertificateService(...args, signer);
  const issue = () =>
    certificates.issue(w.actor, {
      organization_id: SCHOOL,
      award_id: award.id,
      intent_id: 'intent-certificate-1',
    });
  return { w, award, args, signer, certificates, issue };
}
