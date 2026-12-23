/** feature-62 SR-002, SR-003, SR-007 at the subject assignment routes. */
import { Test } from '@nestjs/testing';
import { SupabaseGuard } from '../../auth/supabase.guard';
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
import { PrismaModule } from '../../prisma/prisma.module';
import { PrismaService } from '../../prisma/prisma.service';
import { SubjectAssignmentController } from './subject-assignment.controller';
import { SubjectAssignmentDraftDto } from './subject-assignment.dto';
import { SubjectAssignmentModule } from './subject-assignment.module';
import { SubjectAssignmentService } from './subject-assignment.service';

const draft = {
  school_id: W.schoolA,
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
    const moduleRef = await Test.createTestingModule({
      imports: [SubjectAssignmentModule, PrismaModule],
    })
      .overrideProvider(PrismaService)
      .useValue({})
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .compile();
    // Request-scoped since the approver grant is bound: resolve, not get.
    const controller = await moduleRef.resolve(SubjectAssignmentController);
    const service = await moduleRef.resolve(SubjectAssignmentService);
    const req: ActorRequest = {
      user: {
        sub: W.drafterUser,
        userId: W.drafterUser,
        tenant_id: W.tenant,
      },
    };
    const body = Object.assign(new SubjectAssignmentDraftDto(), draft);
    await expect(controller.draft(body, req)).rejects.toMatchObject({
      response: { code: 'SCHOOL_RECORD.DRAFT_NOT_ALLOWED' },
    });
    await expect(
      controller.publish(uuid(501), body, req),
    ).rejects.toMatchObject({
      response: { code: 'SCHOOL_RECORD.APPROVER_NOT_NAMED' },
    });
    await expect(
      controller.list({ school_id: W.schoolA }, req),
    ).rejects.toMatchObject({
      response: { code: 'SCHOOL_RECORD.READ_NOT_ALLOWED' },
    });
    expect(service).toBeInstanceOf(SubjectAssignmentService);
  });
});
