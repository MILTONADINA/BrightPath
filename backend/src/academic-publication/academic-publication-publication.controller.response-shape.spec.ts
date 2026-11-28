import { ACADEMIC_PUBLICATION_OPERATIONS as OPS } from '../common/capabilities/academic-publication.capabilities';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { AcademicPublicationPublicationController } from './academic-publication-publication.controller';
import { shapeSchool } from './academic-publication-shape.spec-helper';
import {
  LEARNER_A,
  LEARNER_B,
  PUBLISHER,
  REVIEWER,
  actorFor,
  driveLifecycle,
  uuid,
} from './academic-publication.spec-helper';
import { GradeCorrectionService } from './grade-correction.service';
import { GradePublicationService } from './grade-publication.service';

/** INV-CONTRACT-023: publish, correct and withdraw publish what `loadVersionView` returns. */
describe('INV-CONTRACT-023 grade publication responses match their published DTOs', () => {
  afterEach(() => jest.restoreAllMocks());

  it('publish, correct and withdraw: first write and replay of each', async () => {
    const { db, prisma } = shapeSchool();
    const approved = await driveLifecycle(db, 'APPROVED');
    const publications = new GradePublicationService(prisma);
    const publishRequest = {
      intent_id: uuid(),
      audience: 'AUTHORIZED_STAFF' as const,
    };
    const publish = (versionId: string) =>
      publications.publish(
        actorFor(PUBLISHER, OPS.GRADE_PUBLISH),
        versionId,
        publishRequest,
      );
    const published = await publish(approved[LEARNER_A]);
    const republished = await publish(approved[LEARNER_A]);
    const otherPublished = await publications.publish(
      actorFor(PUBLISHER, OPS.GRADE_PUBLISH),
      approved[LEARNER_B],
      { intent_id: uuid(), audience: 'AUTHORIZED_STAFF' },
    );
    const corrections = new GradeCorrectionService(prisma);
    const correctRequest = {
      intent_id: uuid(),
      value: '55',
      reason: 'Re-marked Q4',
    };
    const correct = () =>
      corrections.correct(
        actorFor(REVIEWER, OPS.GRADE_CORRECT),
        published.id,
        correctRequest,
      );
    const corrected = await correct();
    const recorrected = await correct();
    expect(corrected.correction_of_version_id).toBe(published.id);
    const withdrawRequest = {
      intent_id: uuid(),
      reason: 'Entered against the wrong cohort',
      notice: 'Staff were told on 12 June',
    };
    const withdraw = () =>
      publications.withdraw(
        actorFor(PUBLISHER, OPS.GRADE_WITHDRAW),
        otherPublished.id,
        withdrawRequest,
      );
    const withdrawn = await withdraw();
    const rewithdrawn = await withdraw();
    expect(withdrawn.state).toBe('WITHDRAWN');
    const check = (handler: string, bodies: unknown[]) =>
      bodies.flatMap((body) =>
        routeResponseMismatches(
          AcademicPublicationPublicationController,
          handler,
          body,
        ),
      );
    expect([
      ...check('publish', [published, republished, otherPublished]),
      ...check('correct', [corrected, recorrected]),
      ...check('withdraw', [withdrawn, rewithdrawn]),
    ]).toEqual([]);
  });
});
