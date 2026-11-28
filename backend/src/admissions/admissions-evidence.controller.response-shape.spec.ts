import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { AdmissionsEvidenceController } from './admissions-evidence.controller';
import { AdmissionsEvidenceRequestService } from './admissions-evidence-request.service';
import {
  admissionsShapePrisma,
  admitAllScope,
  silentAudit,
} from './testing/admissions-shape.spec-helper';

const TENANT = '10000000-0000-4000-8000-0000000000d1';
const SCHOOL = '20000000-0000-4000-8000-0000000000d1';
const ACTOR = '50000000-0000-4000-8000-0000000000d1';
const APPLICATION = '30000000-0000-4000-8000-0000000000d1';

/** INV-CONTRACT-023: the evidence-request route publishes what `toEvidenceRequestView` returns. */
describe('INV-CONTRACT-023 admissions evidence-request response matches its published DTO', () => {
  it('request evidence: the first write and its replay', async () => {
    const prisma = admissionsShapePrisma({
      admission_applications: [
        {
          id: APPLICATION,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          state: 'SUBMITTED',
        },
      ],
      admission_policy_versions: [
        {
          id: 'a0000000-0000-4000-8000-0000000000d1',
          tenant_id: TENANT,
          organization_id: SCHOOL,
          policy_kind: 'EVIDENCE_CRITERIA',
          version: 1,
          allowed_evidence_purposes: ['BIRTH_RECORD'],
          deadline_policy_ref: 'deadline-14d',
        },
      ],
    });
    const service = new AdmissionsEvidenceRequestService(
      prisma as never,
      silentAudit,
      admitAllScope,
    );
    const request = () =>
      service.requestEvidence(
        TENANT,
        APPLICATION,
        { organization_id: SCHOOL, purpose: 'BIRTH_RECORD', intent_id: 'ev-1' },
        ACTOR,
      );
    const requested = await request();
    const replayed = await request();
    expect(replayed.id).toBe(requested.id);
    for (const body of [requested, replayed]) {
      expect(
        routeResponseMismatches(
          AdmissionsEvidenceController,
          'requestEvidence',
          body,
        ),
      ).toEqual([]);
    }
  });
});
