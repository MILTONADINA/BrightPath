import {
  PENDING_MIGRATION,
  requireAppliedSchema,
} from '../common/pending-schema.helper';

const WHERE_OPERATIONS = new Set([
  'aggregate',
  'count',
  'findFirst',
  'findFirstOrThrow',
  'findMany',
  'findUnique',
  'findUniqueOrThrow',
  'groupBy',
  'update',
  'updateMany',
  'updateManyAndReturn',
]);

/**
 * `upsert` on a tombstoned id would fall into the create path and raise a raw
 * primary-key violation. No caller needs it, so it is refused outright.
 */
const UNSUPPORTED_OPERATIONS = new Set(['upsert']);

export function requireAssessmentSoftDeleteSchema<T>(
  run: () => Promise<T>,
): Promise<T> {
  return requireAppliedSchema(
    'Assessment soft-delete',
    PENDING_MIGRATION.ASSESSMENT_SOFT_DELETE,
    run,
  );
}

type Callable = (...args: unknown[]) => unknown;

function isCallable(value: unknown): value is Callable {
  return typeof value === 'function';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** Add the live-row invariant to the central Prisma assessments delegate. */
export function applyAssessmentSoftDelete<T extends object>(client: T): T {
  const delegate: unknown = Reflect.get(client, 'assessments', client);
  if (!isRecord(delegate)) {
    throw new TypeError('Prisma assessments delegate is unavailable');
  }

  const scopedDelegate = new Proxy(delegate, {
    get(target, property, receiver) {
      const original: unknown = Reflect.get(target, property, receiver);
      if (typeof original !== 'function') return original;

      return (...args: unknown[]): Promise<unknown> => {
        const operation = String(property);
        if (UNSUPPORTED_OPERATIONS.has(operation)) {
          return Promise.reject(
            new TypeError(
              `Prisma assessments.${operation} is not supported: it cannot honour soft-deleted rows`,
            ),
          );
        }
        const deleteOperation =
          operation === 'delete' || operation === 'deleteMany';
        const methodName =
          operation === 'delete'
            ? 'update'
            : operation === 'deleteMany'
              ? 'updateMany'
              : operation;
        const method: unknown = Reflect.get(target, methodName, target);
        if (!isCallable(method)) {
          return Promise.reject(
            new TypeError(`Prisma assessments.${methodName} is unavailable`),
          );
        }

        const scopedArgs = [...args];
        if (WHERE_OPERATIONS.has(methodName)) {
          const first: unknown = scopedArgs[0] ?? {};
          const where: unknown = isRecord(first) ? first.where : undefined;
          const preservedWhere: Record<string, unknown> = isRecord(where)
            ? where
            : {};
          const liveWhere: Record<string, unknown> = Object.assign(
            {},
            preservedWhere,
            { deleted_at: null },
          );
          const nextArgs: Record<string, unknown> = Object.assign({}, first, {
            where: liveWhere,
          });
          if (deleteOperation) {
            Object.assign(nextArgs, { data: { deleted_at: new Date() } });
          }
          scopedArgs[0] = nextArgs;
        }

        return requireAssessmentSoftDeleteSchema(async (): Promise<unknown> => {
          const result: unknown = await method.apply(target, scopedArgs);
          return result;
        });
      };
    },
  });

  return new Proxy(client, {
    get(target, property, receiver) {
      if (property === 'assessments') return scopedDelegate;
      if (property === '$transaction') {
        const transaction: unknown = Reflect.get(target, property, target);
        if (!isCallable(transaction)) return transaction;
        return (...args: unknown[]): unknown => {
          const callback = args[0];
          if (isCallable(callback)) {
            args[0] = (transactionClient: object): unknown =>
              callback.call(
                undefined,
                applyAssessmentSoftDelete(transactionClient),
              );
          }
          return transaction.apply(target, args);
        };
      }
      return Reflect.get(target, property, receiver);
    },
  });
}
