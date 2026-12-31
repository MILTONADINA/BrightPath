/** feature-62 SR-002, SR-003, SR-007 at the subject assignment routes. */
import { world } from '../../approver-grants/approver-grants.spec-helper';
import { compileForRequest } from '../../departments/school-records/approver-binding.spec-helper';
import type { ActorRequest } from '../../departments/school-records/school-record-actor.helper';
import {
  releaseAnswer,
  releaseManifestScenarios,
  validate,
} from '../../departments/school-records/school-record-route.spec-helper';
import {
  W,
  uuid,
} from '../../departments/school-records/school-record-world.spec-helper';
import { SubjectAssignmentController } from './subject-assignment.controller';
import { SubjectAssignmentDraftDto } from './subject-assignment.dto';
import { SubjectAssignmentModule } from './subject-assignment.module';
import { SubjectAssignmentService } from './subject-assignment.service';

const draft = {
  intent_id: uuid(500),
  staff_id: W.member,
  subject_id: W.subject,
  effective_from: '2026-01-01T00:00:00.000Z',
  reason: 'Allocation',
};

describe('staff subject assignment routes', () => {
  it('SR-AC5 refuses malformed input and unknown fields through the DTO', async () => {
    await expect(
      validate(SubjectAssignmentDraftDto, draft),
    ).resolves.toMatchObject(draft);
    for (const bad of [
      { ...draft, subject_id: 'maths' },
      { ...draft, class_id: 'form one' },
      { ...draft, reason: undefined },
      { ...draft, published_by: W.approverUser },
      { ...draft, school_id: W.schoolB },
    ]) {
      await expect(validate(SubjectAssignmentDraftDto, bad)).rejects.toThrow(
        'Bad Request',
      );
    }
  });

  it('SR-AC5 is refused in a release runtime on every route', async () => {
    for (const handler of ['draft', 'publish', 'list']) {
      await expect(
        releaseAnswer(SubjectAssignmentController, handler),
      ).resolves.toMatchObject({
        catalogue: 'RELEASE.OPERATION.DISABLED',
        request: { response: { code: 'RELEASE_AUTHORITY_UNAVAILABLE' } },
      });
    }
  });

  releaseManifestScenarios(SubjectAssignmentController, [
    'draft',
    'publish',
    'list',
  ]);

  it('SR-AC2 takes the actor from the principal and refuses where nothing is granted', async () => {
    // The approver check reads the request, so one is registered.
    const scoped = await compileForRequest(SubjectAssignmentModule, world().db);
    // Request-scoped since the approver grant is bound: resolved per request.
    const controller = await scoped.resolve(SubjectAssignmentController);
    const service = await scoped.resolve(SubjectAssignmentService);
    const req: ActorRequest = {
      user: {
        sub: W.drafterUser,
        userId: W.drafterUser,
        tenant_id: W.tenant,
      },
    };
    const body = Object.assign(new SubjectAssignmentDraftDto(), draft);
    await expect(controller.draft(W.schoolA, body, req)).rejects.toMatchObject({
      response: { code: 'SCHOOL_RECORD.DRAFT_NOT_ALLOWED' },
    });
    await expect(
      controller.publish(W.schoolA, uuid(501), body, req),
    ).rejects.toMatchObject({
      response: { code: 'SCHOOL_RECORD.APPROVER_NOT_NAMED' },
    });
    await expect(controller.list(W.schoolA, {}, req)).rejects.toMatchObject({
      response: { code: 'SCHOOL_RECORD.READ_NOT_ALLOWED' },
    });
    expect(service).toBeInstanceOf(SubjectAssignmentService);
  });
});
