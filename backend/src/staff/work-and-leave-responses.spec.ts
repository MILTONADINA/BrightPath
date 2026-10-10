import { DECORATORS } from '@nestjs/swagger';
import { LeaveController } from './leave/leave.controller';
import { StaffHodController } from './staff-hod.controller';
import { WorkAndLeaveController } from './work-and-leave.controller';
import {
  ERROR_RESPONSES,
  FORBIDS_WITHOUT_ROLES,
  OP_RESPONSES,
  WlErrorEnvelopeDto,
} from './dto/work-and-leave-responses.dto';
import {
  ADMIN,
  T,
  U1,
  actorIn,
  createWorld,
  intent,
  routesOf,
} from '../../test/support/work-and-leave-memory-db';
import {
  OPERATIONS,
  TENANT_ONE,
  outcome,
  ownerOf,
  seedRecords,
} from '../../test/support/work-and-leave-operations';

/**
 * The OpenAPI response contract of the feature 43 operations: every route
 * publishes a typed success body and the error contract of the spec, and what
 * the helpers really return matches the published type field for field. The
 * generated TypeScript and Dart clients are only as honest as this.
 */

const CONTROLLERS = [
  WorkAndLeaveController,
  StaffHodController,
  LeaveController,
];

/** The routes this feature owns (the HOD controller also has legacy HOD routes). */
const OWNED = new Set(Object.keys(OP_RESPONSES));

/** `Op(...)` routes of the three controllers, keyed like OP_RESPONSES. */
const ROUTES = CONTROLLERS.flatMap((controller) =>
  routesOf(controller)
    .filter((r) => OWNED.has(`${r.verb} ${r.path}`))
    .map((r) => ({ controller, ...r, key: `${r.verb} ${r.path}` })),
);

const swaggerResponses = (controller: { prototype: object }, handler: string) =>
  Reflect.getMetadata(
    DECORATORS.API_RESPONSE,
    (controller.prototype as Record<string, object>)[handler],
  ) as Record<string, { type?: unknown; isArray?: boolean }>;

describe('feature 43 response contract (OpenAPI)', () => {
  it('declares a success type for every route and no type for a route that does not exist', () => {
    const routeKeys = new Set(ROUTES.map((r) => r.key));
    expect([...routeKeys].sort()).toEqual(Object.keys(OP_RESPONSES).sort());
    expect(routeKeys.size).toBeGreaterThanOrEqual(31);
  });

  it.each(ROUTES.map((r) => [r.key, r] as const))(
    '%s publishes its success body and exactly the refusals of its verb and gate',
    (_key, route) => {
      const declared = swaggerResponses(route.controller, route.handler);
      const success = route.verb === 'POST' ? '201' : '200';
      expect(declared[success]).toMatchObject({
        type: OP_RESPONSES[route.key].type,
      });
      const gated =
        route.roles !== undefined || FORBIDS_WITHOUT_ROLES.has(route.key);
      const expected = [
        400,
        401,
        ...(gated ? [403] : []),
        404,
        ...(route.verb === 'GET' ? [] : [409, 422]),
        429,
        503,
      ];
      const refusals = Object.keys(declared)
        .filter((status) => status !== success)
        .map(Number)
        .sort();
      expect(refusals).toEqual(expected);
      for (const status of expected) {
        expect(declared[String(status)]).toMatchObject({
          type: WlErrorEnvelopeDto,
          description: ERROR_RESPONSES[status],
        });
      }
    },
  );

  describe('what each operation returns is what it publishes', () => {
    type Declared = {
      type?: unknown;
      isArray?: boolean;
      required?: boolean;
    };
    const declaredProps = (type: object): string[] =>
      (
        (Reflect.getMetadata(
          DECORATORS.API_MODEL_PROPERTIES_ARRAY,
          (type as { prototype: object }).prototype,
        ) as string[] | undefined) ?? []
      ).map((p) => p.slice(1));
    const propMeta = (type: object, prop: string): Declared =>
      Reflect.getMetadata(
        DECORATORS.API_MODEL_PROPERTIES,
        (type as { prototype: object }).prototype,
        prop,
      ) as Declared;
    const isModel = (t: unknown): t is object =>
      typeof t === 'function' &&
      ![String, Number, Boolean, Object, Date, Array].includes(
        t as StringConstructor,
      ) &&
      declaredProps(t).length > 0;

    /** Every key returned is declared; every required declared key is returned. */
    function conform(
      type: object,
      value: unknown,
      where: string,
      problems: string[],
    ): void {
      if (value === null || typeof value !== 'object') {
        problems.push(`${where}: expected an object`);
        return;
      }
      const row = value as Record<string, unknown>;
      const declared = declaredProps(type);
      for (const key of Object.keys(row)) {
        if (!declared.includes(key))
          problems.push(`${where}.${key}: undeclared`);
      }
      for (const key of declared) {
        const meta = propMeta(type, key);
        if (meta.required !== false && !(key in row)) {
          problems.push(`${where}.${key}: declared required but absent`);
        }
        const nested = row[key];
        if (nested !== undefined && nested !== null && isModel(meta.type)) {
          for (const [i, item] of (meta.isArray
            ? (nested as unknown[])
            : [nested]
          ).entries()) {
            conform(meta.type, item, `${where}.${key}[${i}]`, problems);
          }
        }
      }
    }

    /** OPERATIONS names carry the controller prefix; OP_RESPONSES keys do not. */
    const keyOf = (name: string): string => {
      const [verb, path] = name.split(' ');
      if (path.startsWith('staff/leave/')) {
        return `${verb} ${path.slice('staff/leave/'.length)}`;
      }
      if (path.startsWith('staff/timesheets')) {
        return `${verb} ${path.slice('staff/'.length)}`;
      }
      return name;
    };

    let checked = 0;

    it.each(OPERATIONS)('%s', async (name, call) => {
      const w = createWorld();
      const ids = await seedRecords(w, TENANT_ONE);
      let result: unknown;
      const answer = await outcome(async () => {
        result = await call(w, ownerOf(name, ids), ids);
      });
      // an operation refused for a business reason has no success body to check
      if (!answer.ok) return;
      const published = OP_RESPONSES[keyOf(name)];
      expect(published).toBeDefined();
      const problems: string[] = [];
      for (const [i, item] of (published.isArray
        ? (result as unknown[])
        : [result]
      ).entries()) {
        conform(published.type, item, `${name}[${i}]`, problems);
      }
      expect(problems).toEqual([]);
      checked += 1;
    });

    it('also holds for the queue and for filing a request, and the checks were not vacuous', async () => {
      const w = createWorld();
      await seedRecords(w, TENANT_ONE);
      const problems: string[] = [];
      const queue = await w.leave.findAll({} as never, actorIn(T, ADMIN));
      conform(
        OP_RESPONSES['GET requests'].type,
        queue,
        'GET requests',
        problems,
      );
      const filed = await w.leave.createRequest(
        {
          leave_type: 'annual',
          start_date: '2026-09-01',
          end_date: '2026-09-01',
          total_days: 1,
          reason: 'Visit',
          reason_category: 'FAMILY',
        } as never,
        actorIn(T, U1),
      );
      conform(
        OP_RESPONSES['POST requests'].type,
        filed,
        'POST requests',
        problems,
      );
      // a request viewed by its own decider carries the whole request
      const decided = await w.leave.decide(
        String((filed as { id: string }).id),
        { expected_version: 1, decision: 'APPROVED', intent_id: intent() },
        actorIn(T, ADMIN),
      );
      conform(
        OP_RESPONSES['POST requests/:id/decisions'].type,
        decided,
        'decide',
        problems,
      );
      expect(problems).toEqual([]);
      // 29 operation cases above each ran their check when the call succeeded
      expect(checked).toBeGreaterThanOrEqual(20);
    });
  });
});
