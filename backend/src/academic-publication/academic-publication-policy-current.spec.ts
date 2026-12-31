import { AcademicPublicationPolicyService } from './academic-publication-policy.service';
import { AcademicPublicationPolicyCurrentDto } from './dto/academic-publication-policy-response.dto';
import { projectResponse } from '../common/validation/response-projection';
import {
  FakeAcademicDb,
  actorFor,
  TEACHER,
} from './academic-publication.spec-helper';

const actor = actorFor(TEACHER);
const signed = {
  id: 'policy-1',
  tenant_id: actor.tenantId,
  organization_id: actor.organizationId,
  version: 1,
  signed_at: new Date('2026-12-21T12:00:00Z'),
  signed_by: 'admin-1',
  superseded_at: null,
  moderation_required: false,
  appeal_enabled: false,
  appeal_window_days: null,
  appeal_evidence_minimum: null,
  bulk_attendance_enabled: false,
  bulk_grade_draft_enabled: true,
};

function setup() {
  const db = new FakeAcademicDb();
  return {
    db,
    service: new AcademicPublicationPolicyService(db.asPrisma(), {
      requireNamedApproverInTransaction: jest.fn(),
    }),
  };
}

it('returns the current signed version and body, not a newer draft or superseded row', async () => {
  const { db, service } = setup();
  db.tables.academic_publication_policies = [
    signed,
    { ...signed, id: 'draft-2', version: 2, signed_at: null, signed_by: null },
    { ...signed, id: 'old-3', version: 3, superseded_at: new Date() },
  ];
  const result = await service.current(actor);
  expect(result).toEqual({ policy: signed });
  expect(projectResponse(AcademicPublicationPolicyCurrentDto, result)).toEqual({
    policy: {
      id: signed.id,
      version: 1,
      signed_at: signed.signed_at,
      signed_by: 'admin-1',
      superseded_at: null,
      moderation_required: false,
      appeal_enabled: false,
      appeal_window_days: null,
      appeal_evidence_minimum: null,
      bulk_attendance_enabled: false,
      bulk_grade_draft_enabled: true,
    },
  });
});

it('returns explicit null when none is signed, including an unsigned draft', async () => {
  const { db, service } = setup();
  await expect(service.current(actor)).resolves.toEqual({ policy: null });
  db.tables.academic_publication_policies = [{ ...signed, signed_at: null }];
  await expect(service.current(actor)).resolves.toEqual({ policy: null });
});

it.each([
  { ...actor, organizationId: 'other-school' },
  { ...actor, tenantId: 'other-tenant' },
])('does not read another scope: %j', async (other) => {
  const { db, service } = setup();
  db.tables.academic_publication_policies = [signed];
  await expect(service.current(other)).resolves.toEqual({ policy: null });
});
