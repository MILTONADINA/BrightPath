import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { AcademicAssessmentPolicyController } from './academic-assessment-policy.controller';
import {
  SCHOOL,
  TENANT,
  assessmentDouble,
  policyRow,
} from './academic-assessment-shape.spec-helper';
import { AssessmentPolicyVersionsService } from './assessment-policy-versions.service';

/** INV-CONTRACT-023: the policy list publishes what `listPolicyVersions` returns. */
describe('INV-CONTRACT-023 assessment policy page matches its published DTO', () => {
  it('listPolicies: a page with a cursor, an ended version with a descriptor, and an empty page', async () => {
    const findMany = jest
      .fn()
      .mockResolvedValue([])
      .mockResolvedValueOnce([policyRow(3), policyRow(2)])
      .mockResolvedValueOnce([
        policyRow(1, {
          effective_to: new Date('2027-06-30T00:00:00Z'),
          descriptor_profile_key: 'cbc-descriptors-v1',
          status_semantics: {},
        }),
      ]);
    const service = new AssessmentPolicyVersionsService(
      assessmentDouble({ assessment_policy_versions: { findMany } }),
    );
    const scope = { tenantWide: false, organizationIds: [SCHOOL] };
    const list = (cursor?: string) =>
      service.list(
        { organization_id: SCHOOL, limit: 1, cursor },
        scope,
        TENANT,
      );
    const first = await list();
    const last = await list(first.next_cursor ?? undefined);
    const empty = await list();
    expect(first.next_cursor).toBe('3');
    expect(last.items[0].effective_to).toBe('2027-06-30');
    expect(empty.items).toEqual([]);
    const mismatches = [first, last, empty].flatMap((body) =>
      routeResponseMismatches(
        AcademicAssessmentPolicyController,
        'listPolicies',
        body,
      ),
    );
    expect(mismatches).toEqual([]);
  });
});
