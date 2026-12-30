import { readdirSync } from 'fs';
import { RequestMethod } from '@nestjs/common';
import {
  GUARDS_METADATA,
  METHOD_METADATA,
  PATH_METADATA,
  ROUTE_ARGS_METADATA,
} from '@nestjs/common/constants';
import { RouteParamtypes } from '@nestjs/common/enums/route-paramtypes.enum';
import { getMetadataStorage } from 'class-validator';
import { IS_PUBLIC_KEY } from '../auth/public.decorator';
import { ErrorCode } from '../common/errors/error-codes';
import { SKIP_IDEMPOTENCY_KEY } from '../common/skip-idempotency.decorator';
import { CronSecretGuard } from '../common/guards/cron-secret.guard';
import { ADMISSIONS_EFFECT_CARDINALITY } from './admissions-effect-cardinality';
import { AdmissionsIdempotencyKeyGuard } from './admissions-idempotency-key.guard';
import { AdmissionsReleaseGuard } from './admissions-release.guard';
import {
  build,
  codeOf,
  dto,
  offerId,
  requestAs,
  TENANT,
} from './testing/admissions-capacity.spec-helper';

/*
 * FR-019 (INV-CONC-002, INV-CONC-008, INV-CONC-030, API-OP-AC-001),
 * features/feature-04-admissions.md. API-OP-AC-001 asks for an inventory test
 * that enumerates every route and rejects a missing mapping. This test loads
 * EVERY controller file under src/admissions and checks EVERY mutating route,
 * so a new effectful route that forgets the Idempotency-Key guard or the
 * intent_id the effect is bound to fails here. The real capacity controller
 * and service then show the ZERO_OR_ONE effect, the digest binding and the
 * capacity arbitration by the authoritative write.
 */

type Ctor = abstract new (...args: never[]) => unknown;
type Route = {
  controller: Ctor;
  name: string;
  handler: (...args: unknown[]) => unknown;
  method: RequestMethod;
};

/*
 * The one closed exemption. The pre-authentication lead route (FR-013, FR-020)
 * has no actor to bind a key to and deduplicates by the stored contact digest,
 * so a key can never reveal that a lead exists. It must stay @Public and
 * @SkipIdempotency; any other route that skips the key fails this test. The
 * wording conflict between FR-019 ("every mutating operation") and FR-020 is a
 * spec finding recorded in the PR, not decided here.
 */
const PRE_AUTH_EXEMPT = ['AdmissionsLeadPublicController.submit'];

const MUTATING = new Set<RequestMethod>([
  RequestMethod.POST,
  RequestMethod.PUT,
  RequestMethod.PATCH,
  RequestMethod.DELETE,
]);

function routes(): Route[] {
  const out: Route[] = [];
  for (const file of readdirSync(__dirname).filter((f) =>
    f.endsWith('.controller.ts'),
  )) {
    const mod = require(`./${file}`) as Record<string, unknown>;
    for (const value of Object.values(mod)) {
      if (
        typeof value !== 'function' ||
        Reflect.getMetadata(PATH_METADATA, value) === undefined
      ) {
        continue;
      }
      const controller = value as Ctor;
      const proto = controller.prototype as Record<string, unknown>;
      for (const name of Object.getOwnPropertyNames(proto)) {
        const fn = proto[name];
        if (name === 'constructor' || typeof fn !== 'function') continue;
        const method = Reflect.getMetadata(METHOD_METADATA, fn) as
          RequestMethod | undefined;
        if (method === undefined) continue;
        out.push({
          controller,
          name,
          handler: fn as Route['handler'],
          method,
        });
      }
    }
  }
  return out;
}

function guardChain(route: Route): unknown[] {
  return [
    ...((Reflect.getMetadata(GUARDS_METADATA, route.controller) as
      unknown[] | undefined) ?? []),
    ...((Reflect.getMetadata(GUARDS_METADATA, route.handler) as
      unknown[] | undefined) ?? []),
  ];
}

/** The validated class of the route's @Body() parameter, if any. */
function bodyType(route: Route): Ctor | undefined {
  const args =
    (Reflect.getMetadata(ROUTE_ARGS_METADATA, route.controller, route.name) as
      Record<string, { index: number }> | undefined) ?? {};
  const types =
    (Reflect.getMetadata(
      'design:paramtypes',
      route.controller.prototype as object,
      route.name,
    ) as Ctor[] | undefined) ?? [];
  const key = Object.keys(args).find((k) =>
    k.startsWith(`${RouteParamtypes.BODY}:`),
  );
  return key === undefined ? undefined : types[args[key].index];
}

function validatedProperties(type: Ctor): Set<string> {
  return new Set(
    getMetadataStorage()
      .getTargetValidationMetadatas(type as never, '', true, false)
      .map((m) => m.propertyName),
  );
}

describe('INV-CONC-002 INV-CONC-008 INV-CONC-030 API-OP-AC-001 FR-019: whole-row mutation inventory', () => {
  it('INV-CONC-002 INV-CONC-008 INV-CONC-030 API-OP-AC-001 FR-019: every mutating admissions route, found by scanning every controller file, declares ZERO_OR_ONE, requires an Idempotency-Key after the release guard and binds a validated intent_id; the effect is ZERO_OR_ONE per intent, bound to its digest, and capacity is arbitrated by the write', async () => {
    const all = routes();
    const mutating = all.filter(
      (r) => MUTATING.has(r.method) && !guardChain(r).includes(CronSecretGuard),
    );
    expect(all.length).toBeGreaterThanOrEqual(16);
    expect(mutating.length).toBeGreaterThanOrEqual(10);

    // Every route declares its effect cardinality; no declaration is stale.
    const names = all.map((r) => `${r.controller.name}.${r.name}`);
    expect([...names].sort()).toEqual(
      Object.keys(ADMISSIONS_EFFECT_CARDINALITY).sort(),
    );
    for (const route of all) {
      const declared =
        ADMISSIONS_EFFECT_CARDINALITY[`${route.controller.name}.${route.name}`];
      const expected = guardChain(route).includes(CronSecretGuard)
        ? 'ZERO_OR_ONE_PER_ITEM'
        : MUTATING.has(route.method)
          ? 'ZERO_OR_ONE'
          : 'NONE';
      expect(`${route.controller.name}.${route.name}=${declared}`).toBe(
        `${route.controller.name}.${route.name}=${expected}`,
      );
    }

    const offenders: string[] = [];
    const exempt = mutating
      .map((r) => `${r.controller.name}.${r.name}`)
      .filter((n) => PRE_AUTH_EXEMPT.includes(n));
    expect(exempt).toEqual(PRE_AUTH_EXEMPT);
    for (const route of mutating) {
      const name = `${route.controller.name}.${route.name}`;
      if (PRE_AUTH_EXEMPT.includes(name)) {
        if (
          Reflect.getMetadata(IS_PUBLIC_KEY, route.handler) !== true ||
          Reflect.getMetadata(SKIP_IDEMPOTENCY_KEY, route.handler) !== true
        ) {
          offenders.push(`${name}: exemption is not a public pre-auth route`);
        }
        continue;
      }
      const chain = guardChain(route);
      const key = chain.indexOf(AdmissionsIdempotencyKeyGuard);
      if (key < 0 || key < chain.indexOf(AdmissionsReleaseGuard)) {
        offenders.push(`${name}: no Idempotency-Key guard after release`);
      }
      const body = bodyType(route);
      if (body === undefined || !validatedProperties(body).has('intent_id')) {
        offenders.push(`${name}: body binds no validated intent_id`);
      }
    }
    expect(offenders).toEqual([]);

    // ZERO_OR_ONE per intent, bound to the effect digest, capacity arbitrated
    // by the authoritative write (real controller and service).
    const { controller, double } = await build({ capacity: 1, offers: 2 });
    const first = await controller.reserve(
      requestAs(TENANT),
      offerId(1),
      dto({ intent_id: 'intent-fr019-row-1' }),
    );
    const replay = await controller.reserve(
      requestAs(TENANT),
      offerId(1),
      dto({ intent_id: 'intent-fr019-row-1' }),
    );
    const changed = await controller
      .reserve(
        requestAs(TENANT),
        offerId(1),
        dto({
          intent_id: 'intent-fr019-row-1',
          period_id: '90000000-0000-0000-0000-00000000f0fe',
        }),
      )
      .catch((error: unknown) => error);
    const other = await controller
      .reserve(
        requestAs(TENANT),
        offerId(2),
        dto({ intent_id: 'intent-fr019-row-2' }),
      )
      .catch((error: unknown) => error);
    expect(replay.id).toBe(first.id);
    expect(codeOf(changed)).toBe(
      ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    );
    expect(codeOf(other)).toBe(ErrorCode.ADMISSIONS_CAPACITY_EXHAUSTED);
    expect(double.tables.admission_capacity_reservations).toHaveLength(1);
  });
});
