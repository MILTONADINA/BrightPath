import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { AdmissionsCorrectionController } from './admissions-correction.controller';
import { AdmissionsCorrectionService } from './admissions-correction.service';
import {
  admissionsShapePrisma,
  admitAllScope,
  silentAudit,
} from './testing/admissions-shape.spec-helper';

const TENANT = '10000000-0000-4000-8000-0000000000c1';
const SCHOOL = '20000000-0000-4000-8000-0000000000c1';
const ACTOR = '50000000-0000-4000-8000-0000000000c1';
const APPLICATION = '30000000-0000-4000-8000-0000000000c1';

/** INV-CONTRACT-023: the correction route publishes what the correction `toView` returns. */
describe('INV-CONTRACT-023 admissions correction response matches its published DTO', () => {
  it('correct: the first write and its replay', async () => {
    const prisma = admissionsShapePrisma({
      admission_applications: [
        {
          id: APPLICATION,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          state: 'SUBMITTED',
          version: 1,
        },
      ],
    });
    const service = new AdmissionsCorrectionService(
      prisma as never,
      silentAudit,
      admitAllScope,
    );
    const correct = () =>
      service.correctApplication(
        TENANT,
        APPLICATION,
        {
          organization_id: SCHOOL,
          base_version: 1,
          correction_kind: 'EVIDENCE_CHANGED',
          reason: 'Certificate re-issued',
          intent_id: 'cor-1',
        },
        ACTOR,
      );
    const corrected = await correct();
    const replayed = await correct();
    expect(replayed.id).toBe(corrected.id);
    for (const body of [corrected, replayed]) {
      expect(
        routeResponseMismatches(
          AdmissionsCorrectionController,
          'correctApplication',
          body,
        ),
      ).toEqual([]);
    }
  });
});
