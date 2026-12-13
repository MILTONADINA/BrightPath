import 'reflect-metadata';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import type { ExecutionContext, Type } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { RequestMethod } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { ReleaseCatalogueAdmissionService } from '../../release-catalogue/release-catalogue-admission.service';
import { ReleaseDisableStateService } from '../../release-control/release-disable-state.service';
import { v1Db } from './message-v1-disabled.spec-helper';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { DurableProcessAdmissionGuard } from '../../common/durable-process/durable-process-admission.guard';
import { MessageVersionsController } from '../../messages/message-versions/message-versions.controller';
import { ConversationMessageVersionsController } from '../../messages/conversation-message-versions.controller';
import { ConversationParticipantsController } from '../../messages/conversation-participants.controller';
import { ConversationsCrudController } from '../../messages/conversations-crud.controller';
import { ConversationsParentTeacherController } from '../../messages/conversations-parent-teacher.controller';
import { RealTimeMessagesController } from '../../messages/messages.controller';
import { MessagesConversationsController } from '../../messages/messages-conversations.controller';
import { MessagesInboxQueryController } from '../../messages/messages-inbox-query.controller';
import { DomainException } from '../../common/errors/domain.exception';
import { ReleaseOperationGuard } from '../../common/guards/release-operation.guard';
import { ReleaseCatalogueGateService } from '../../release-catalogue/release-catalogue-gate.service';
import { RELEASE_CATALOGUE_ENTRIES } from '../../release-catalogue/release-catalogue.entries';
import { RecordBoundariesMessagesReadController } from './record-boundaries-messages-read.controller';
import { RecordBoundariesMessagesSendController } from './record-boundaries-messages-send.controller';

/**
 * BP-MESSAGE-DIRECT-001 FR-027 / BP-MESSAGE-GROUP-001 FR-029, OWNER-COMMS-001:
 * messaging is "absent from the build" in FIRST_SCHOOL_PORTAL_V1. This sweeps
 * EVERY route handler of the prototype conversation path (src/messages,
 * @SkipRoles) and of the record-boundaries message path against the real
 * release catalogue and the real global ReleaseOperationGuard. A handler with
 * no catalogue entry is refused 404 RELEASE.OPERATION.DISABLED in a
 * release-restricted runtime before the handler runs.
 */
const CONTROLLERS: readonly Type<object>[] = [
  MessageVersionsController,
  ConversationMessageVersionsController,
  ConversationParticipantsController,
  ConversationsCrudController,
  ConversationsParentTeacherController,
  RealTimeMessagesController,
  MessagesConversationsController,
  MessagesInboxQueryController,
  RecordBoundariesMessagesReadController,
  RecordBoundariesMessagesSendController,
];

const HANDLERS = CONTROLLERS.flatMap((controller) =>
  Object.getOwnPropertyNames(controller.prototype)
    .filter(
      (name) =>
        name !== 'constructor' &&
        Reflect.hasMetadata(METHOD_METADATA, controller.prototype[name]),
    )
    .map((name) => ({
      controller,
      name,
      method: Reflect.getMetadata(
        METHOD_METADATA,
        controller.prototype[name],
      ) as RequestMethod,
      handler: controller.prototype[name] as () => unknown,
      path: Reflect.getMetadata(
        PATH_METADATA,
        controller.prototype[name],
      ) as string,
    })),
);

function ctx(entry: (typeof HANDLERS)[number]): ExecutionContext {
  return new ExecutionContextHost([{}], entry.controller, entry.handler);
}

function gate() {
  const catalogue = new ReleaseCatalogueGateService(
    RELEASE_CATALOGUE_ENTRIES,
    new ReleaseCatalogueAdmissionService(v1Db().prisma, ''),
  );
  const state = Object.assign(new ReleaseDisableStateService(v1Db().prisma), {
    isDisabled: jest.fn().mockResolvedValue(false),
    isDisabledFresh: jest.fn().mockResolvedValue(false),
  });
  return {
    catalogue,
    guard: new ReleaseOperationGuard(new Reflector(), state, catalogue),
  };
}

const TITLE =
  'BP-MESSAGE-DIRECT-001 FR-027 BP-MESSAGE-GROUP-001 FR-029 NOT_PROVEN (built and enabled; disabled in V1 per OWNER-COMMS-001, release refusal proved)';
const ENV_KEYS = ['NODE_ENV', 'VERCEL', 'VERCEL_ENV'] as const;

describe('message routes under the V1 release gate (disabled in V1)', () => {
  const saved: Partial<Record<(typeof ENV_KEYS)[number], string | undefined>> =
    {};
  beforeEach(() => {
    for (const key of ENV_KEYS) saved[key] = process.env[key];
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;
  });
  afterEach(() => {
    for (const key of ENV_KEYS) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  });

  it(`${TITLE}: the sweep finds the message handlers, including both direct and group sends`, () => {
    expect(HANDLERS.length).toBeGreaterThanOrEqual(20);
    const sends = HANDLERS.filter(
      (h) => h.controller === RecordBoundariesMessagesSendController,
    ).map((h) => h.path);
    expect(sends).toEqual(
      expect.arrayContaining([
        expect.stringContaining('direct'),
        expect.stringContaining('group'),
      ]),
    );
  });

  it.each(HANDLERS.map((h) => [`${h.controller.name}.${h.name}`, h] as const))(
    `${TITLE}: %s has no catalogue entry`,
    async (_label, entry) => {
      const { verdict } = await gate().catalogue.evaluate(ctx(entry));
      expect(verdict).toEqual(
        expect.objectContaining({
          allow: false,
          reason: 'UNLISTED_BINDING',
          code: 'RELEASE.OPERATION.DISABLED',
        }),
      );
    },
  );

  it.each(HANDLERS.map((h) => [`${h.controller.name}.${h.name}`, h] as const))(
    `${TITLE}: a release-restricted runtime refuses %s with 404 before the handler runs`,
    async (_label, entry) => {
      process.env.NODE_ENV = 'production';
      const thrown = await gate()
        .guard.canActivate(ctx(entry))
        .then(
          () => null,
          (error: unknown) => error,
        );
      expect(thrown).toBeInstanceOf(DomainException);
      expect((thrown as DomainException).getStatus()).toBe(404);
      expect((thrown as DomainException).code).toBe(
        'RELEASE.OPERATION.DISABLED',
      );
    },
  );

  describe('real controllers over HTTP with the real restricted release guard', () => {
    const apps = new Map<Type<object>, INestApplication>();
    const downstreamGuard = { canActivate: jest.fn(() => true) };

    beforeAll(async () => {
      for (const controller of CONTROLLERS) {
        const moduleRef = await Test.createTestingModule({
          controllers: [controller],
        })
          .useMocker(() => ({}))
          .overrideGuard(SupabaseGuard)
          .useValue(downstreamGuard)
          .overrideGuard(RolesGuard)
          .useValue(downstreamGuard)
          .overrideGuard(DurableProcessAdmissionGuard)
          .useValue(downstreamGuard)
          .compile();
        const app = moduleRef.createNestApplication({ logger: false });
        apps.set(controller, app);
        app.setGlobalPrefix('api/v1');
        const { catalogue } = gate();
        app.useGlobalGuards(
          new ReleaseOperationGuard(
            new Reflector(),
            Object.assign(new ReleaseDisableStateService(v1Db().prisma), {
              isDisabledFresh: async () => false,
            }),
            catalogue,
          ),
        );
        await app.init();
      }
    });

    afterAll(async () => {
      for (const app of apps.values()) await app.close();
    });

    it.each(HANDLERS)(
      `${TITLE}: HTTP $controller.name.$name is refused before authentication, pipes or services`,
      async (entry) => {
        process.env.NODE_ENV = 'production';
        downstreamGuard.canActivate.mockClear();
        const app = apps.get(entry.controller);
        if (!app) throw new Error('Controller was not booted');
        const prefix = Reflect.getMetadata(
          PATH_METADATA,
          entry.controller,
        ) as string;
        const url = `/api/v1/${prefix}/${entry.path}`
          .replace(/\/+/g, '/')
          .replace(/:[^/]+/g, '11111111-1111-4111-8111-111111111111')
          .replace(/\/$/, '');
        const method = RequestMethod[entry.method];
        const client = request(app.getHttpServer());
        const verbs = {
          [RequestMethod.GET]: () => client.get(url),
          [RequestMethod.POST]: () => client.post(url),
          [RequestMethod.PATCH]: () => client.patch(url),
          [RequestMethod.DELETE]: () => client.delete(url),
        };
        const send = verbs[entry.method as keyof typeof verbs];
        if (!send) throw new Error(`Uncovered HTTP method: ${method}`);
        const response = await send().send({});
        expect(response.status).toBe(404);
        expect(response.body.code).toBe('RELEASE.OPERATION.DISABLED');
        expect(downstreamGuard.canActivate).not.toHaveBeenCalled();
        console.log(
          `MESSAGE_V1_RESTRICTED ${entry.controller.name}.${entry.name} ${method} ${url} status=${response.status} code=${response.body.code}`,
        );
      },
    );
  });
});
