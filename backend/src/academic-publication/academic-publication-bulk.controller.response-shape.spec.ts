import { ACADEMIC_PUBLICATION_OPERATIONS as OPS } from '../common/capabilities/academic-publication.capabilities';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { AcademicPublicationBulkController } from './academic-publication-bulk.controller';
import { shapeSchool } from './academic-publication-shape.spec-helper';
import {
  ASSESSMENT,
  LEARNER_A,
  LEARNER_B,
  TEACHER,
  actorFor,
  driveLifecycle,
  uuid,
} from './academic-publication.spec-helper';
import { GradeBulkDraftService } from './grade-bulk-draft.service';

/**
 * INV-CONTRACT-023: the bulk preview publishes the `computeChanges` list with
 * its digest; the confirm publishes what `loadIntentVersionViews` returns.
 */
describe('INV-CONTRACT-023 bulk draft preview and confirm match their published DTOs', () => {
  afterEach(() => jest.restoreAllMocks());

  it('preview, then confirm: the appended drafts and their replay', async () => {
    const { db, prisma } = shapeSchool({ bulk_grade_draft_enabled: true });
    await driveLifecycle(db, 'DRAFT', '30');
    const service = new GradeBulkDraftService(prisma);
    const entries = [
      { learner_id: LEARNER_A, value: '35' },
      { learner_id: LEARNER_B, value: '41.5' },
    ];
    const preview = await service.preview(actorFor(TEACHER), ASSESSMENT, {
      entries,
    });
    const request = {
      intent_id: uuid(),
      preview_digest: preview.preview_digest,
      entries,
    };
    const confirm = () =>
      service.confirm(
        actorFor(TEACHER, OPS.GRADE_BULK_DRAFT_CONFIRM),
        ASSESSMENT,
        request,
      );
    const done = await confirm();
    const replay = await confirm();
    expect(done.versions).toHaveLength(2);
    expect(preview.changes).toHaveLength(2);
    const mismatches = [
      ...routeResponseMismatches(
        AcademicPublicationBulkController,
        'preview',
        preview,
      ),
      ...[done, replay].flatMap((body) =>
        routeResponseMismatches(
          AcademicPublicationBulkController,
          'confirm',
          body,
        ),
      ),
    ];
    expect(mismatches).toEqual([]);
  });
});
