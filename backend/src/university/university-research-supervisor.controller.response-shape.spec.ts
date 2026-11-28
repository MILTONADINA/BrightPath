import type { supervisor_assignments } from '@prisma/client';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { UniversityResearchSupervisorController } from './university-research-supervisor.controller';
import { UniversityResearchSupervisorService } from './university-research-supervisor.service';
import { supervisorDigest } from './research-supervisor.helper';
import {
  AT,
  INTENT,
  LATER,
  ORG,
  PROJECT,
  ROW_ID,
  STAFF,
  TENANT,
  USER,
  asPrisma,
  fakePrisma,
  grantingCapability,
  researchContext,
  seedProject,
} from './university-research-shape.spec-helper';

/**
 * INV-CONTRACT-023: an assignment publishes `supervisorAssignmentView`. The
 * committed intent and a fresh write use the same mapper over a
 * `supervisor_assignments` row; `valid_to` is covered open and closed.
 */
describe('INV-CONTRACT-023 university research supervisor response matches its published DTO', () => {
  it.each([null, LATER])(
    'assign: the committed assignment (valid_to %s)',
    async (validTo) => {
      const fake = fakePrisma();
      seedProject(fake);
      const dto = {
        intent_id: INTENT,
        supervisor_id: STAFF,
        role: 'supervisor' as const,
        proposal_version: 1,
        reason: 'Subject expertise',
      };
      const row: supervisor_assignments = {
        id: ROW_ID,
        tenant_id: TENANT,
        organization_id: ORG,
        project_id: PROJECT,
        supervisor_id: STAFF,
        role: 'supervisor',
        valid_from: AT,
        valid_to: validTo,
        rule_version: 1,
        proposal_version: 1,
        recorded_by: USER,
        intent_id: INTENT,
        intent_digest: supervisorDigest(PROJECT, dto),
        created_at: AT,
      };
      fake.supervisor_assignments.findFirst.mockResolvedValue(row);
      const service = new UniversityResearchSupervisorService(
        asPrisma(fake),
        grantingCapability() as never,
      );
      const body = await service.assign(researchContext(), PROJECT, dto);
      expect(
        routeResponseMismatches(
          UniversityResearchSupervisorController,
          'assign',
          body,
        ),
      ).toEqual([]);
    },
  );
});
