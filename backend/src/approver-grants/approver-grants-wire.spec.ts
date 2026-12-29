import { Logger } from '@nestjs/common';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { NamedApproverService } from './named-approver.service';
import {
  FAMILY,
  OTHER,
  SCHOOL,
  TENANT,
  world,
} from './approver-grants.spec-helper';

/** feature-30 FR-027: what a screen receives, not only what is thrown. */
const original = process.env.NODE_ENV;
beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => {
  process.env.NODE_ENV = original;
  jest.restoreAllMocks();
});

it('sends the not-named-yet code with the invite-and-name prompt through the production error filter', async () => {
  const refusal = await new NamedApproverService(world().prisma, {
    user: { tenant_id: TENANT },
  })
    .requireNamedApprover(SCHOOL, FAMILY, OTHER)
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
        code: 'APPROVER_NOT_NAMED_YET',
        message:
          'No approver named yet. Invite a person and name them as an approver.',
      }),
    }),
  );
});
