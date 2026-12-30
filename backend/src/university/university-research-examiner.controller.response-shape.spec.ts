import type { examiner_appointments } from '@prisma/client';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { UniversityResearchExaminerController } from './university-research-examiner.controller';
import { UniversityResearchExaminerService } from './university-research-examiner.service';
import { examinerDigest } from './university-research-examiner.helper';
import {
  AT,
  INTENT,
  ORG,
  OTHER_ID,
  PROJECT,
  ROW_ID,
  TENANT,
  USER,
  asPrisma,
  fakePrisma,
  grantingCapability,
  researchContext,
  seedProject,
} from './university-research-shape.spec-helper';

/**
 * INV-CONTRACT-023: an appointment publishes `examinerAppointmentView` (with
 * the minimised examiner). The committed intent and a fresh write use the same
 * mapper over an `examiner_appointments` row.
 */
describe('INV-CONTRACT-023 university research examiner response matches its published DTO', () => {
  it.each([false, true])(
    'appoint: the committed appointment (external %s)',
    async (external) => {
      const fake = fakePrisma();
      seedProject(fake);
      const dto = { intent_id: INTENT, examiner_id: OTHER_ID, external };
      const row: examiner_appointments = {
        id: ROW_ID,
        tenant_id: TENANT,
        organization_id: ORG,
        project_id: PROJECT,
        examiner_id: OTHER_ID,
        external,
        rule_version: 2,
        appointed_by: USER,
        intent_id: INTENT,
        intent_digest: examinerDigest(PROJECT, dto),
        created_at: AT,
      };
      fake.examiner_appointments.findFirst.mockResolvedValue(row);
      const service = new UniversityResearchExaminerService(
        asPrisma(fake),
        grantingCapability() as never,
      );
      const body = await service.appoint(researchContext(), PROJECT, dto);
      expect(
        routeResponseMismatches(
          UniversityResearchExaminerController,
          'appoint',
          body,
        ),
      ).toEqual([]);
    },
  );
});
