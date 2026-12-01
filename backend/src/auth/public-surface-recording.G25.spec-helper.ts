import { HttpException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';

export interface RecordedCall {
  model: string;
  operation: string;
  args: unknown;
}

/** No production connection: Nest injects this recording port, not Prisma. */
export async function recordingBoundary(
  answer: (model: string, operation: string, args: unknown) => unknown = () =>
    null,
) {
  const calls: RecordedCall[] = [];
  const writes: RecordedCall[] = [];
  const client = new Proxy(
    {},
    {
      get: (_target, model) => {
        if (typeof model !== 'string' || model === 'then') return undefined;
        const invoke = (operation: string, args: unknown) => {
          const call = { model, operation, args };
          calls.push(call);
          if (
            ![
              'findFirst',
              'findUnique',
              'findMany',
              'count',
              'aggregate',
              'groupBy',
            ].includes(operation)
          )
            writes.push(call);
          return Promise.resolve(answer(model, operation, args));
        };
        if (model.startsWith('$'))
          return (args: unknown) => invoke('raw', args);
        return new Proxy(
          {},
          {
            get: (_delegate, operation) => (args: unknown) =>
              invoke(String(operation), args),
          },
        );
      },
    },
  );
  const module = await Test.createTestingModule({
    providers: [{ provide: PrismaService, useValue: client }],
  }).compile();
  return {
    prisma: module.get(PrismaService),
    calls,
    writes,
    close: () => module.close(),
  };
}

export async function refusal(invoke: () => unknown) {
  try {
    await invoke();
  } catch (error) {
    if (error instanceof HttpException)
      return { status: error.getStatus(), body: error.getResponse() };
    throw error;
  }
  throw new Error('Expected an HTTP refusal');
}

export function throttle(
  handler: object,
  tier: string,
  limit: number,
  ttl: number,
) {
  expect(Reflect.getMetadata(`THROTTLER:LIMIT${tier}`, handler)).toBe(limit);
  expect(Reflect.getMetadata(`THROTTLER:TTL${tier}`, handler)).toBe(ttl);
}
