import { GUARDS_METADATA } from '@nestjs/common/constants';
import {
  SchoolCapabilityGuard,
  SCHOOL_CAPABILITY_KEY,
} from '../auth/role-grants/school-capability.guard';
import { AcademicPublicationReadsController } from './academic-publication-reads.controller';

/**
 * INV-AUTHZ-046: SchoolCapabilityGuard refuses a handler that declares no
 * capability ("capability=undeclared"). The published and history read-backs
 * admit through admitAcademicOperation (ACADEMIC_PUBLICATION_LIST_A: published
 * -> BP-GRADE-PUBLISH-001; history -> APPROVE | CORRECT | WITHDRAW), so the guard
 * must sit on the review-queue handler only, never on the whole controller.
 */
describe('INV-AUTHZ-046 academic publication read-backs are admitted by their own operation check', () => {
  const proto = AcademicPublicationReadsController.prototype;
  const guardsOf = (target: object) =>
    (Reflect.getMetadata(GUARDS_METADATA, target) as unknown[] | undefined) ??
    [];

  it('BP-GRADE-APPROVE-001: the controller does not apply the capability guard to every handler', () => {
    expect(guardsOf(AcademicPublicationReadsController)).not.toContain(
      SchoolCapabilityGuard,
    );
  });

  it('BP-GRADE-APPROVE-001: the review queue keeps its guard and its approve-only declaration', () => {
    expect(guardsOf(proto.listReviewQueue)).toContain(SchoolCapabilityGuard);
    expect(
      Reflect.getMetadata(SCHOOL_CAPABILITY_KEY, proto.listReviewQueue),
    ).toEqual(['BP-GRADE-APPROVE-001']);
  });

  it('BP-GRADE-PUBLISH-001: the published and history read-backs check their operation in the handler', () => {
    for (const handler of [proto.listPublished, proto.history]) {
      expect(guardsOf(handler)).not.toContain(SchoolCapabilityGuard);
      expect(String(handler)).toContain('admitAcademicOperation');
    }
  });
});
