import { BadRequestException } from '@nestjs/common';
import { from, lastValueFrom } from 'rxjs';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import { AssignmentFileUploadsController } from './assignment-file-uploads.controller';
import { AssignmentIdempotencyKeyGuard } from './assignment-idempotency-key.guard';
import { AssignmentRemindersController } from './assignment-reminders.controller';

const ID = '11111111-1111-4111-8111-111111111111';
const KEY = 'assignment-op:0f8fad5b-d9cb-469f-a165-70867728950e';

/** In-memory `idempotency_keys` honouring the unique-key insert contract. */
function fakeKeyStore() {
  const rows = new Map<string, Record<string, unknown>>();
  return {
    idempotency_keys: {
      create: jest.fn(({ data }: { data: { key: string } }) => {
        if (rows.has(data.key)) {
          return Promise.reject(
            Object.assign(new Error('dup'), { code: 'P2002' }),
          );
        }
        rows.set(data.key, { ...data });
        return Promise.resolve(data);
      }),
      findFirst: jest.fn(({ where }: { where: { key: string } }) =>
        Promise.resolve(rows.get(where.key) ?? null),
      ),
      update: jest.fn(
        ({ where, data }: { where: { key: string }; data: object }) => {
          rows.set(where.key, { ...rows.get(where.key), ...data });
          return Promise.resolve(rows.get(where.key));
        },
      ),
      updateMany: jest.fn(() => Promise.resolve({ count: 0 })),
    },
  };
}

type Route = {
  name: string;
  path: string;
  build: () => {
    call: (req: unknown) => Promise<unknown>;
    effect: jest.Mock;
    controller: object;
    method: string;
  };
};

const principal = {
  user: { sub: 'u1', tenant_id: 't1' },
  userRoles: ['admin'],
};

const routes: Route[] = [
  {
    name: 'POST /assignments/:id/reminders',
    path: `/assignments/${ID}/reminders`,
    build: () => {
      const effect = jest.fn().mockResolvedValue([{ id: 'r1' }]);
      const controller = new AssignmentRemindersController({
        createReminders: effect,
      } as never);
      return {
        controller,
        method: 'createReminders',
        effect,
        call: (req) =>
          Promise.resolve(
            controller.createReminders(ID, { reminders: [] }, req as never),
          ),
      };
    },
  },
  {
    name: 'POST /assignments/:assignmentId/files',
    path: `/assignments/${ID}/files`,
    build: () => {
      const effect = jest.fn().mockResolvedValue({ id: 'f1', name: 'a.pdf' });
      const controller = new AssignmentFileUploadsController({
        uploadAssignmentFile: effect,
      } as never);
      return {
        controller,
        method: 'uploadAssignmentFile',
        effect,
        call: (req) =>
          controller.uploadAssignmentFile(ID, undefined, req as never),
      };
    },
  },
  {
    name: 'POST /assignments/submissions/:submissionId/files',
    path: `/assignments/submissions/${ID}/files`,
    build: () => {
      const effect = jest.fn().mockResolvedValue({ id: 'f2', name: 'b.pdf' });
      const controller = new AssignmentFileUploadsController({
        uploadSubmissionFile: effect,
      } as never);
      return {
        controller,
        method: 'uploadSubmissionFile',
        effect,
        call: (req) =>
          controller.uploadSubmissionFile(ID, undefined, req as never),
      };
    },
  },
];

/** Run the route's method-level guards, the global interceptor, then the handler. */
async function dispatch(
  route: ReturnType<Route['build']>,
  interceptor: IdempotencyInterceptor,
  path: string,
  key?: string,
) {
  const request = {
    ...principal,
    method: 'POST',
    path,
    url: path,
    headers: key ? { 'idempotency-key': key } : {},
    body: {},
    query: {},
    params: { id: ID },
  };
  const context = {
    switchToHttp: () => ({ getRequest: () => request }),
  };
  const proto = Object.getPrototypeOf(route.controller) as Record<
    string,
    unknown
  >;
  const guards = (Reflect.getMetadata(
    '__guards__',
    proto[route.method] as object,
  ) ?? []) as Array<new () => { canActivate: (c: unknown) => boolean }>;
  for (const Guard of guards) new Guard().canActivate(context);
  return lastValueFrom(
    interceptor.intercept(context as never, {
      handle: () => from(route.call(request)),
    }),
  );
}

describe.each(routes)('idempotency contract: $name', (spec) => {
  it('rejects a request without Idempotency-Key and performs no effect', async () => {
    const route = spec.build();
    const interceptor = new IdempotencyInterceptor(fakeKeyStore() as never);
    await expect(
      dispatch(route, interceptor, spec.path),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(route.effect).not.toHaveBeenCalled();
  });

  it('does not repeat the effect when the same key is replayed', async () => {
    const route = spec.build();
    const interceptor = new IdempotencyInterceptor(fakeKeyStore() as never);
    const first = await dispatch(route, interceptor, spec.path, KEY);
    const replay = await dispatch(route, interceptor, spec.path, KEY);
    expect(route.effect).toHaveBeenCalledTimes(1);
    expect(replay).toEqual(first);
  });

  it('still performs a distinct operation under a different key', async () => {
    const route = spec.build();
    const interceptor = new IdempotencyInterceptor(fakeKeyStore() as never);
    await dispatch(route, interceptor, spec.path, KEY);
    await dispatch(route, interceptor, spec.path, `${KEY}-second`);
    expect(route.effect).toHaveBeenCalledTimes(2);
  });
});

describe('AssignmentIdempotencyKeyGuard', () => {
  const run = (key: unknown) =>
    new AssignmentIdempotencyKeyGuard().canActivate({
      switchToHttp: () => ({
        getRequest: () => ({ headers: { 'idempotency-key': key } }),
      }),
    } as never);

  it('accepts a well-formed key', () => expect(run(KEY)).toBe(true));
  it.each([undefined, '', 'short', 'has space in it!', 'x'.repeat(129), ['a']])(
    'rejects %p',
    (key) => expect(() => run(key)).toThrow(BadRequestException),
  );
});
