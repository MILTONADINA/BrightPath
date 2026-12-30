import { randomUUID } from 'crypto';

/** In-memory comm_mutation_intents for service specs (unique tenant_id + intent_id). */
export function fakeCommIntents() {
  const rows: Array<Record<string, unknown>> = [];
  return {
    rows,
    findFirst: jest.fn(
      (args: { where: { tenant_id: string; intent_id: string } }) =>
        Promise.resolve(
          rows.find(
            (r) =>
              r.tenant_id === args.where.tenant_id &&
              r.intent_id === args.where.intent_id,
          ) ?? null,
        ),
    ),
    create: jest.fn((args: { data: Record<string, unknown> }) => {
      if (
        rows.some(
          (r) =>
            r.tenant_id === args.data.tenant_id &&
            r.intent_id === args.data.intent_id,
        )
      ) {
        return Promise.reject(
          Object.assign(new Error('unique'), { code: 'P2002' }),
        );
      }
      const row = { id: randomUUID(), ...args.data };
      rows.push(row);
      return Promise.resolve(row);
    }),
  };
}

/** A fresh intent id per mutation call. */
export const nextIntent = (): string => randomUUID();
