import { AcademicPublicationPolicyService } from '../academic-publication-policy.service';
import {
  FakeAcademicDb,
  actorFor,
  TEACHER,
  uuid,
} from '../academic-publication.spec-helper';

const drafter = actorFor(TEACHER);
const values = {
  moderation_required: false,
  appeal_enabled: false,
  appeal_window_days: null,
  appeal_evidence_minimum: null,
  bulk_attendance_enabled: false,
  bulk_grade_draft_enabled: false,
};

function setup() {
  const db = new FakeAcademicDb();
  return { db, service: new AcademicPublicationPolicyService(db.asPrisma()) };
}

it('AC1 trace (base behaviour): one person drafts and signs the school policy', async () => {
  const { service } = setup();
  const row = await service.draft(drafter, values, uuid());
  await expect(service.sign(drafter, row.id, uuid())).resolves.toMatchObject({
    signed_by: drafter.actorId,
  });
});
