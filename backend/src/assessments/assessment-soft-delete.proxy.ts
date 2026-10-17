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

/** Add the live-row invariant to the central Prisma assessments delegate. */
export function applyAssessmentSoftDelete<T extends object>(client: T): T {
  const delegate = Reflect.get(client, 'assessments', client);
  if (!delegate || typeof delegate !== 'object') {
    throw new TypeError('Prisma assessments delegate is unavailable');
  }

  const scopedDelegate = new Proxy(delegate, {
    get(target, property, receiver) {
      const original = Reflect.get(target, property, receiver);
      if (typeof original !== 'function') return original;

      return (...args: unknown[]) => {
        const operation = String(property);
        if (UNSUPPORTED_OPERATIONS.has(operation)) {
          throw new TypeError(
            `Prisma assessments.${operation} is not supported: it cannot honour soft-deleted rows`,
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
        const method = Reflect.get(target, methodName, target);
        if (typeof method !== 'function') {
          throw new TypeError(
            `Prisma assessments.${methodName} is unavailable`,
          );
        }

        const scopedArgs = [...args];
        if (WHERE_OPERATIONS.has(methodName)) {
          const first = scopedArgs[0] ?? {};
          const where =
            first && typeof first === 'object'
              ? Reflect.get(first, 'where')
              : undefined;
          const preservedWhere =
            where && typeof where === 'object' ? where : {};
          const liveWhere = Object.assign({}, preservedWhere, {
            deleted_at: null,
          });
          const nextArgs = Object.assign({}, first, { where: liveWhere });
          if (deleteOperation) {
            Object.assign(nextArgs, { data: { deleted_at: new Date() } });
          }
          scopedArgs[0] = nextArgs;
        }

        return requireAssessmentSoftDeleteSchema(async () =>
          Reflect.apply(method, target, scopedArgs),
        );
      };
    },
  });

  return new Proxy(client, {
    get(target, property, receiver) {
      if (property === 'assessments') return scopedDelegate;
      if (property === '$transaction') {
        const transaction = Reflect.get(target, property, target);
        if (typeof transaction !== 'function') return transaction;
        return (...args: unknown[]) => {
          const callback = args[0];
          if (typeof callback === 'function') {
            args[0] = (transactionClient: object) =>
              Reflect.apply(callback, undefined, [
                applyAssessmentSoftDelete(transactionClient),
              ]);
          }
          return Reflect.apply(transaction, target, args);
        };
      }
      return Reflect.get(target, property, receiver);
    },
  });
}
