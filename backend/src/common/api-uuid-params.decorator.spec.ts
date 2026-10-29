import 'reflect-metadata';
import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { DECORATORS } from '@nestjs/swagger';
import { ROUTE_ARGS_METADATA } from '@nestjs/common/constants';
import { ApiUuidParams } from './api-uuid-params.decorator';
import { AssignmentFileUploadsController } from '../assignments/assignment-file-uploads.controller';
import { AssignmentFilesController } from '../assignments/assignment-files.controller';
import { LmsAssignmentsController } from '../lms/lms-assignments.controller';
import { LmsForumsController } from '../lms/lms-forums.controller';
import { LmsMaterialsController } from '../lms/lms-materials.controller';
import { LmsMaterialsWriteController } from '../lms/lms-materials-write.controller';
import { LmsReadsController } from '../lms/lms-reads.controller';
import { LmsSubmissionsController } from '../lms/lms-submissions.controller';
import { ConversationParticipantsController } from '../messages/conversation-participants.controller';
import { ConversationsCrudController } from '../messages/conversations-crud.controller';
import { ConversationsParentTeacherController } from '../messages/conversations-parent-teacher.controller';
import { MessagesConversationsController } from '../messages/messages-conversations.controller';
import { MessagesInboxQueryController } from '../messages/messages-inbox-query.controller';

type ResponseMap = Record<string, { description?: string }>;
type ParamMeta = { name: string; format?: string };
type ArgMap = Record<string, { data?: string; pipes?: unknown[] }>;

/** The path params a handler guards with ParseUUIDPipe, read from Nest metadata. */
function uuidParams(proto: object, method: string): string[] {
  const args = (Reflect.getMetadata(
    ROUTE_ARGS_METADATA,
    proto.constructor,
    method,
  ) ?? {}) as ArgMap;
  return Object.values(args)
    .filter((a) =>
      a.pipes?.some((p) => p === ParseUUIDPipe || p instanceof ParseUUIDPipe),
    )
    .map((a) => String(a.data));
}

const handlers = (ctor: { prototype: object }) =>
  Object.getOwnPropertyNames(ctor.prototype).filter(
    (n) =>
      n !== 'constructor' &&
      typeof Reflect.get(ctor.prototype, n) === 'function',
  );

describe('ApiUuidParams', () => {
  class Probe {
    @Get(':a/:b')
    @ApiUuidParams(['a', 'b'], { status: 200, description: 'ok' })
    one(@Param('a') _a: string, @Param('b') _b: string) {
      return [_a, _b];
    }

    @Get(':a')
    @ApiUuidParams(['a'])
    two(@Param('a') _a: string) {
      return _a;
    }
  }
  Controller('probe')(Probe);

  it('documents every id as a uuid and publishes the 400', () => {
    const proto = Probe.prototype;
    const params = Reflect.getMetadata(
      DECORATORS.API_PARAMETERS,
      proto.one,
    ) as ParamMeta[];
    expect(params.map((p) => [p.name, p.format])).toEqual([
      ['a', 'uuid'],
      ['b', 'uuid'],
    ]);
    const responses = Reflect.getMetadata(
      DECORATORS.API_RESPONSE,
      proto.one,
    ) as ResponseMap;
    expect(responses['400'].description).toBe(
      'Invalid a or b (must be a UUID)',
    );
    expect(responses['200'].description).toBe('ok');
  });

  it('adds no success response unless asked', () => {
    const responses = Reflect.getMetadata(
      DECORATORS.API_RESPONSE,
      Probe.prototype.two,
    ) as ResponseMap;
    expect(Object.keys(responses)).toEqual(['400']);
  });
});

describe('launch controllers publish what their ParseUUIDPipe enforces', () => {
  const controllers = [
    AssignmentFileUploadsController,
    AssignmentFilesController,
    LmsAssignmentsController,
    LmsForumsController,
    LmsMaterialsController,
    LmsMaterialsWriteController,
    LmsReadsController,
    LmsSubmissionsController,
    ConversationParticipantsController,
    ConversationsCrudController,
    ConversationsParentTeacherController,
    MessagesConversationsController,
    MessagesInboxQueryController,
  ];
  const cases = controllers.flatMap((ctor) =>
    handlers(ctor)
      .map((method) => ({
        ctor,
        method,
        ids: uuidParams(ctor.prototype, method),
      }))
      .filter((c) => c.ids.length > 0)
      .map((c) => [`${ctor.name}.${c.method}`, c] as const),
  );

  it('covers a meaningful number of guarded routes', () => {
    expect(cases.length).toBeGreaterThanOrEqual(24);
  });

  it.each(cases)(
    '%s documents format uuid and a 400',
    (_label, { ctor, method, ids }) => {
      const handler = Reflect.get(ctor.prototype, method) as object;
      const params = (Reflect.getMetadata(DECORATORS.API_PARAMETERS, handler) ??
        []) as ParamMeta[];
      for (const id of ids) {
        expect([id, params.find((p) => p.name === id)?.format]).toEqual([
          id,
          'uuid',
        ]);
      }
      const responses = (Reflect.getMetadata(
        DECORATORS.API_RESPONSE,
        handler,
      ) ?? {}) as ResponseMap;
      const classLevel = (Reflect.getMetadata(DECORATORS.API_RESPONSE, ctor) ??
        {}) as ResponseMap;
      expect(Object.keys({ ...classLevel, ...responses })).toContain('400');
    },
  );
});
