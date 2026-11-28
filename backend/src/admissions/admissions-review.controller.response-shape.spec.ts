import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { AdmissionsReviewController } from './admissions-review.controller';
import { AdmissionsReviewService } from './admissions-review.service';
import {
  admissionsShapePrisma,
  admitAllScope,
  silentAudit,
} from './testing/admissions-shape.spec-helper';

const TENANT = '10000000-0000-4000-8000-0000000000f1';
const SCHOOL = '20000000-0000-4000-8000-0000000000f1';
const ACTOR = '50000000-0000-4000-8000-0000000000f1';
const APPLICATION = '30000000-0000-4000-8000-0000000000f1';

/** INV-CONTRACT-023: the review route publishes what the review `toView` returns. */
describe('INV-CONTRACT-023 admissions review response matches its published DTO', () => {
  it('record review: the first write and its replay', async () => {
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
    const service = new AdmissionsReviewService(
      prisma as never,
      silentAudit,
      admitAllScope,
    );
    const review = () =>
      service.recordReview(
        TENANT,
        APPLICATION,
        {
          organization_id: SCHOOL,
          state: 'IN_REVIEW',
          source_versions: { evidence_policy: 2 },
          conflict_declaration: false,
          intent_id: 'rv-1',
        },
        ACTOR,
      );
    const recorded = await review();
    const replayed = await review();
    expect(replayed.id).toBe(recorded.id);
    for (const body of [recorded, replayed]) {
      expect(
        routeResponseMismatches(
          AdmissionsReviewController,
          'recordReview',
          body,
        ),
      ).toEqual([]);
    }
  });
});
