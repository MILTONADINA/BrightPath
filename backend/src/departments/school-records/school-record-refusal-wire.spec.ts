import { Logger } from '@nestjs/common';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { HttpExceptionFilter } from '../../common/filters/http-exception.filter';
import { PrismaService } from '../../prisma/prisma.service';
import { DepartmentMembershipService } from './department-membership.service';
import {
  DenyAllSchoolRecordApprovers,
  DenyAllSchoolRecordDrafters,
} from './school-record.types';

/** feature-62 SR-003: what a screen receives, not only what is thrown. */
const original = process.env.NODE_ENV;
beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => {
  process.env.NODE_ENV = original;
  jest.restoreAllMocks();
});

it('sends the not-named code with a message to invite and name an approver through the production error filter', async () => {
  // Refused before any read, so the service never touches its database.
  const refusal = await new DepartmentMembershipService(
    new PrismaService(),
    new DenyAllSchoolRecordApprovers(),
    new DenyAllSchoolRecordDrafters(),
  )
    .publish(
      { tenantId: 'tenant', userId: 'person' },
      '40000000-0000-4000-8000-000000000001',
      { school_id: 'school', intent_id: 'intent' },
    )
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
        code: 'SCHOOL_RECORD.APPROVER_NOT_NAMED',
        message:
          'Publishing needs a person the school named as approver. Invite a colleague and name them as approver.',
      }),
    }),
  );
});
