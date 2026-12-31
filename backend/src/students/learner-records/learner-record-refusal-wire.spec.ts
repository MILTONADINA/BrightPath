import { Logger } from '@nestjs/common';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { HttpExceptionFilter } from '../../common/filters/http-exception.filter';
import { PrismaService } from '../../prisma/prisma.service';
import { LearnerRecordPublicationService } from './learner-record-publication.service';

/** feature-03 FR-013: what a screen receives, not only what is thrown. */
const original = process.env.NODE_ENV;
beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => {
  process.env.NODE_ENV = original;
  jest.restoreAllMocks();
});

it('sends the not-named code with a message to invite and name an approver through the production error filter', async () => {
  // An unknown version answers like an unnamed caller (no existence leak).
  const prisma = Object.assign(new PrismaService(), {
    learner_record_versions: { findFirst: () => Promise.resolve(null) },
  });
  const authority = {
    draftingSchoolId: () => Promise.resolve(null),
    isNamedApprover: () => Promise.resolve(false),
  };
  const refusal = await new LearnerRecordPublicationService(prisma, authority)
    .publish('tenant', 'person', 'student-achievement', 'version', {
      intent_id: 'intent',
    })
    .catch((error: unknown) => error);
  process.env.NODE_ENV = 'production';
  const json = jest.fn();
  const response = { status: jest.fn(() => ({ json })), setHeader: jest.fn() };
  const request = { path: '/x', url: '/x', method: 'POST', headers: {} };
  new HttpExceptionFilter().catch(
    refusal,
    new ExecutionContextHost([request, response]),
  );
  expect(response.status).toHaveBeenCalledWith(403);
  expect(json).toHaveBeenCalledWith(
    expect.objectContaining({
      error: expect.objectContaining({
        code: 'LEARNER_RECORD.APPROVER.NOT_NAMED',
        message:
          'The school has not named you to publish these records. Invite a person and name them as an approver.',
        details: { next_step: 'INVITE_AND_NAME_APPROVER' },
      }),
    }),
  );
});
