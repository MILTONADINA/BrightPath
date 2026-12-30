import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { TertiaryOfferingPublicationController } from './tertiary-offering-publication.controller';
import { UniversityOfferingPublicationService } from './university-offering-publication.service';
import { universityTestRequest } from './university-test-context.spec-helper';
import { tertiaryShapeController } from './university-tertiary-shape.spec-helper';
import {
  lecturerFact,
  providerFact,
} from './university-qualification-facts.spec-helper';

const TENANT = 'tenant-1';
const SCHOOL = 'school-a';
const OFFERING = '11111111-1111-4111-8111-111111111111';
const STAFF = '33333333-3333-4333-8333-333333333333';

const since = new Date('2020-01-01');
const leaf = { tenant_id: TENANT, organization_id: SCHOOL };

/** INV-CONTRACT-023: the publication route publishes `OfferingPublicationResult`. */
describe('INV-CONTRACT-023 tertiary offering publication response matches its published DTO', () => {
  it('publish: with one lecturer, then its replay', async () => {
    const controller = await tertiaryShapeController(
      TertiaryOfferingPublicationController,
      [UniversityOfferingPublicationService],
      {
        organizations: [{ id: SCHOOL, tenant_id: TENANT }],
        course_offerings: [
          {
            id: OFFERING,
            ...leaf,
            max_enrollment: null,
            courses: { credit_hours: 3, theory_hours: 2, practical_hours: 1 },
          },
        ],
        tertiary_catalogue_publications: [
          {
            ...leaf,
            publication_version: 2,
            manifest: [{ kind: 'programme', id: 'BSC-CS' }],
          },
        ],
        tertiary_programme_versions: [
          {
            ...leaf,
            programme_key: 'BSC-CS',
            version: 3,
            academic_program_id: 'ap-BSC-CS',
          },
        ],
        tertiary_academic_period_versions: [
          { ...leaf, period_key: '2026-S1', version: 1 },
        ],
        university_qualification_facts: [
          ...[
            {
              ...leaf,
              provider_code: 'on-campus',
              admitted_from: since,
              revoked_at: null,
            },
          ].map(providerFact),
          ...[
            {
              ...leaf,
              staff_id: STAFF,
              programme_key: 'BSC-CS',
              effective_from: since,
              effective_to: null,
            },
          ].map(lecturerFact),
        ],
        tertiary_workload_rule_versions: [
          {
            ...leaf,
            version: 1,
            max_courses: 2,
            max_credit_hundredths: 600,
            effective_from: since,
          },
        ],
        staff: [{ id: STAFF, ...leaf, employment_status: 'active' }],
      },
    );
    const req = universityTestRequest(
      TENANT,
      'coordinator-1',
      'program_coordinator',
      SCHOOL,
    );
    const body = {
      intent_id: 'intent-offering-publish-01',
      organization_id: SCHOOL,
      offering_id: OFFERING,
      catalogue_publication_version: 2,
      programme_key: 'BSC-CS',
      programme_version: 3,
      period_key: '2026-S1',
      period_version: 1,
      delivery_provider: 'on-campus',
      category: 'core',
      capacity: { physical: 60, instructional: 40, safety: 50 },
      lecturer_ids: [STAFF],
    };
    const published = await controller.publish(body, req);
    const replay = await controller.publish(body, req);
    expect([published.status, replay.status]).toEqual([
      'published',
      'replayed',
    ]);
    expect(published.lecturer_count).toBe(1);
    for (const result of [published, replay]) {
      expect(
        routeResponseMismatches(
          TertiaryOfferingPublicationController,
          'publish',
          result,
        ),
      ).toEqual([]);
    }
  });
});
