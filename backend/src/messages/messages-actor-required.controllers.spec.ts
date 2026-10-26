import 'reflect-metadata';
import { UnauthorizedException } from '@nestjs/common';
import { PATH_METADATA, ROUTE_ARGS_METADATA } from '@nestjs/common/constants';
import { RouteParamtypes } from '@nestjs/common/enums/route-paramtypes.enum';
import { ConversationParticipantsController } from './conversation-participants.controller';
import { ConversationsCrudController } from './conversations-crud.controller';
import { ConversationsParentTeacherController } from './conversations-parent-teacher.controller';
import { MessagesConversationsController } from './messages-conversations.controller';
import { MessagesInboxQueryController } from './messages-inbox-query.controller';
import { RealTimeMessagesController } from './messages.controller';
import { LmsReadsController } from '../lms/lms-reads.controller';
import { LmsAssignmentsController } from '../lms/lms-assignments.controller';
import { LmsForumsController } from '../lms/lms-forums.controller';
import { LmsSubmissionsController } from '../lms/lms-submissions.controller';

/**
 * Attachment attribution (`uploaded_by`) and every message/LMS read must come
 * from the required-actor API: a request whose JWT carries no subject is a
 * 401 before any service (Prisma runs as service_role) is reached.
 */
type Ctor = new (...deps: unknown[]) => object;

function strictStub(): unknown {
  const fail = (): never => {
    throw new Error('service must not be called without an actor');
  };
  return new Proxy(fail, { get: () => strictStub(), apply: fail });
}

function handlersOf(ctrl: Ctor): string[] {
  return Object.getOwnPropertyNames(ctrl.prototype).filter(
    (name) =>
      name !== 'constructor' &&
      Reflect.getMetadata(
        PATH_METADATA,
        (ctrl.prototype as Record<string, object>)[name],
      ) !== undefined,
  );
}

function argsFor(ctrl: Ctor, handler: string, request: object): unknown[] {
  const meta =
    (Reflect.getMetadata(ROUTE_ARGS_METADATA, ctrl, handler) as
      Record<string, { index: number }> | undefined) ?? {};
  const size = Math.max(-1, ...Object.values(meta).map((m) => m.index)) + 1;
  const args: unknown[] = Array.from({ length: size }, () => undefined);
  for (const [key, { index }] of Object.entries(meta)) {
    const type = Number(key.split(':')[0]);
    if (type === RouteParamtypes.REQUEST) args[index] = request;
    else if (type === RouteParamtypes.BODY || type === RouteParamtypes.QUERY) {
      args[index] = {};
    } else args[index] = '00000000-0000-4000-8000-000000000000';
  }
  return args;
}

const CONTROLLERS: Ctor[] = [
  ConversationParticipantsController,
  ConversationsCrudController,
  ConversationsParentTeacherController,
  MessagesConversationsController,
  MessagesInboxQueryController,
  RealTimeMessagesController,
  LmsReadsController,
  LmsAssignmentsController,
  LmsForumsController,
  LmsSubmissionsController,
];

const CASES = CONTROLLERS.flatMap((ctrl) =>
  handlersOf(ctrl).map(
    (handler) => [`${ctrl.name}.${handler}`, ctrl, handler] as const,
  ),
);

describe('messages and LMS request identity (required actor)', () => {
  it('covers routed handlers', () => {
    expect(CASES.length).toBeGreaterThan(20);
  });

  it.each(CASES)(
    '%s refuses a request with no JWT subject (401)',
    async (_l, ctrl, handler) => {
      const deps = (Reflect.getMetadata('design:paramtypes', ctrl) ??
        []) as unknown[];
      const instance = new ctrl(...deps.map(() => strictStub()));
      const fn = (ctrl.prototype as Record<string, unknown>)[handler] as (
        ...a: unknown[]
      ) => unknown;
      const request = { user: { tenant_id: 'tenant-1' }, userRoles: [] };
      await expect(
        Promise.resolve().then(() =>
          Reflect.apply(fn, instance, argsFor(ctrl, handler, request)),
        ),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    },
  );
});
