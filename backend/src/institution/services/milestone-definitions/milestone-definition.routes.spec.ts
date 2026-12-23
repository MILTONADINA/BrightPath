/** feature-62 SR-002, SR-003, SR-007 at the milestone definition routes. */
import { world } from '../../../approver-grants/approver-grants.spec-helper';
import { compileForRequest } from '../../../departments/school-records/approver-binding.spec-helper';
import type { ActorRequest } from '../../../departments/school-records/school-record-actor.helper';
import {
  releaseAnswer,
  releaseManifestScenarios,
  validate,
} from '../../../departments/school-records/school-record-route.spec-helper';
import {
  W,
  uuid,
} from '../../../departments/school-records/school-record-world.spec-helper';
import { MilestoneDefinitionController } from './milestone-definition.controller';
import { MilestoneDefinitionDraftDto } from './milestone-definition.dto';
import { MilestoneDefinitionModule } from './milestone-definition.module';

const draft = {
  intent_id: uuid(500),
  effective_from: '2026-01-01T00:00:00.000Z',
  reason: 'Review',
  domain: 'synthetic',
  milestone_name: 'Synthetic wording',
  age_range_months_min: 1,
  age_range_months_max: 2,
  indicators: ['one'],
};

describe('milestone definition routes', () => {
  it('SR-AC5 refuses malformed input and unknown fields through the DTO', async () => {
    await expect(
      validate(MilestoneDefinitionDraftDto, draft),
    ).resolves.toMatchObject(draft);
    for (const bad of [
      { ...draft, domain: '' },
      { ...draft, age_range_months_min: -1 },
      { ...draft, indicators: 'one' },
      { ...draft, milestone_id: 'first' },
      { ...draft, retention_days: 30 },
      { ...draft, school_id: W.schoolB },
    ]) {
      await expect(validate(MilestoneDefinitionDraftDto, bad)).rejects.toThrow(
        'Bad Request',
      );
    }
  });

  it('SR-AC5 is refused in a release runtime on every route', async () => {
    for (const handler of ['draft', 'publish', 'list']) {
      await expect(
        releaseAnswer(MilestoneDefinitionController, handler),
      ).resolves.toMatchObject({
        catalogue: 'RELEASE.OPERATION.DISABLED',
        request: { response: { code: 'RELEASE_AUTHORITY_UNAVAILABLE' } },
      });
    }
  });

  releaseManifestScenarios(MilestoneDefinitionController, [
    'draft',
    'publish',
    'list',
  ]);

  it('SR-AC2 takes the actor from the principal and refuses where nothing is granted', async () => {
    // The approver check reads the request, so one is registered.
    const scoped = await compileForRequest(
      MilestoneDefinitionModule,
      world().db,
    );
    // Request-scoped since the approver grant is bound: resolved per request.
    const controller = await scoped.resolve(MilestoneDefinitionController);
    const req: ActorRequest = {
      user: {
        sub: W.drafterUser,
        userId: W.drafterUser,
        tenant_id: W.tenant,
      },
    };
    const body = Object.assign(new MilestoneDefinitionDraftDto(), draft);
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
  });
});
