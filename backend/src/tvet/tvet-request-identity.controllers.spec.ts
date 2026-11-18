import {
  ForbiddenException,
  Type,
  UnauthorizedException,
} from '@nestjs/common';
import {
  METHOD_METADATA,
  PATH_METADATA,
  ROUTE_ARGS_METADATA,
} from '@nestjs/common/constants';
import { RouteParamtypes } from '@nestjs/common/enums/route-paramtypes.enum';
import { TvetAssessmentsController } from './tvet-assessments.controller';
import { TvetAttachmentTransitionsController } from './tvet-attachment-transitions.controller';
import { TvetAttachmentsController } from './tvet-attachments.controller';
import { TvetIndustryReportingController } from './tvet-industry-reporting.controller';
import { TvetIndustryController } from './tvet-industry.controller';
import { TvetLogbookController } from './tvet-logbook.controller';
import { TvetStatsController } from './tvet-stats.controller';
import { TvetUnitInstructorController } from './tvet-unit-instructor.controller';
import { TvetController } from './tvet.controller';

/**
 * Every handler below derives tenant and/or actor from the verified JWT. A
 * request lacking either must be refused at the boundary (403 / 401) and must
 * never reach a service: Prisma runs as service_role and bypasses RLS.
 */
type Row = readonly [method: string, needsTenant: boolean, needsActor: boolean];
const CONTROLLERS: ReadonlyArray<readonly [Type<object>, readonly Row[]]> = [
  [
    TvetAssessmentsController,
    [
      ['createAssessment', true, true],
      ['findAssessments', true, true],
      ['getStudentProgress', true, true],
    ],
  ],
  [
    TvetAttachmentTransitionsController,
    [
      ['approveAttachment', true, true],
      ['startAttachment', true, false],
      ['completeAttachment', true, false],
      ['gradeAttachment', true, false],
    ],
  ],
  [
    TvetAttachmentsController,
    [
      ['createAttachment', true, false],
      ['findAttachments', true, false],
      ['findAttachment', true, false],
      ['updateAttachment', true, false],
    ],
  ],
  [
    TvetIndustryReportingController,
    [
      ['getPlacements', true, false],
      ['getInstructorWorkload', true, false],
    ],
  ],
  [
    TvetIndustryController,
    [
      ['getTrades', true, false],
      ['getTradeById', true, false],
      ['createTrade', true, false],
      ['updateTrade', true, false],
      ['deleteTrade', true, false],
      ['getPartners', true, false],
      ['getPartnerById', true, false],
      ['createPartner', true, false],
      ['updatePartner', true, false],
      ['deletePartner', true, false],
    ],
  ],
  [
    TvetLogbookController,
    [
      ['addLogbookEntry', true, true],
      ['findLogbookEntries', true, true],
      ['updateLogbookEntry', true, true],
      ['approveLogbookEntry', true, true],
      ['getInstructorUnits', true, true],
      ['getPendingAssessmentsCount', true, true],
      ['getInstructorTraineeCount', true, true],
      ['getPendingLogbooksCount', true, false],
    ],
  ],
  [
    TvetStatsController,
    [
      ['getStats', true, true],
      ['getPrincipalStats', true, true],
      ['getLiaisonStats', true, true],
      ['getHodStats', true, true],
      ['getWorkshopStats', true, true],
      ['getPassRates', true, true],
    ],
  ],
  [TvetUnitInstructorController, [['assign', false, true]]],
  [
    TvetController,
    [
      ['createCompetencyUnit', true, false],
      ['findAllCompetencyUnits', true, false],
      ['findCompetencyUnit', true, false],
    ],
  ],
];

/**
 * Feature-91 FR-014 / FR-009: the legacy in-place unit and assessment writes
 * are retired. They refuse for EVERY caller (with or without identity) with
 * the typed 409 before reading identity or touching any dependency.
 */
const RETIRED: ReadonlyArray<readonly [Type<object>, string, string]> = [
  [
    TvetAssessmentsController,
    'updateAssessment',
    'COMPETENCY.OUTCOME_IMMUTABLE',
  ],
  [
    TvetAssessmentsController,
    'deleteAssessment',
    'COMPETENCY.OUTCOME_IMMUTABLE',
  ],
  [TvetController, 'updateCompetencyUnit', 'COMPETENCY.UNIT_VERSION_CONFLICT'],
  [TvetController, 'deleteCompetencyUnit', 'COMPETENCY.UNIT_VERSION_CONFLICT'],
];

// Any call into a dependency fails the test: nothing may be reached. Reading
// a method is allowed (argument expressions are evaluated after the lookup).
const untouchable = (): object =>
  new Proxy(
    {},
    {
      get: (_target, prop) => () => {
        throw new Error(`dependency called: ${String(prop)}`);
      },
    },
  );

// `cls.length` is the constructor arity (type metadata is not emitted under
// transpile-only ts-jest).
function build(cls: Type<object>) {
  return Reflect.construct(
    cls,
    Array.from({ length: cls.length }, () => untouchable()),
  );
}

// Resolves to whatever the handler threw (sync or async); undefined if it ran.
async function refusalOf(call: () => unknown): Promise<unknown> {
  try {
    await call();
  } catch (error) {
    return error;
  }
  return undefined;
}

// Places the request ONLY in the slot the @Req()/@Request() decorator fills.
// A custom param decorator (e.g. @CurrentUser) receives the request's user.
function argsFor(cls: Type<object>, method: string, req: { user: object }) {
  const meta: Record<string, unknown> =
    Reflect.getMetadata(ROUTE_ARGS_METADATA, cls, method) ?? {};
  const slots = Object.keys(meta).map((key) => {
    const [type, index] = key.split(':');
    return { type, index: Number(index) };
  });
  const args: unknown[] = Array.from(
    { length: Math.max(-1, ...slots.map((s) => s.index)) + 1 },
    () => ({}),
  );
  let injected = false;
  for (const { type, index } of slots) {
    if (type === String(RouteParamtypes.REQUEST)) {
      args[index] = req;
      injected = true;
    } else if (type.includes('__customRouteArgs__')) {
      args[index] = req.user;
      injected = true;
    }
  }
  expect(injected).toBe(true);
  return args;
}

const NO_IDENTITY = { user: {} };
const NO_TENANT = { user: { sub: 'actor-1' } };
const NO_ACTOR = { user: { tenant_id: 'tenant-1' } };

describe('tvet request identity fails closed', () => {
  for (const [cls, rows] of CONTROLLERS) {
    describe(cls.name, () => {
      for (const [method, needsTenant, needsActor] of rows) {
        describe(method, () => {
          it('is a routed handler', () => {
            const handler = cls.prototype[method];
            expect(Reflect.getMetadata(METHOD_METADATA, handler)).toBeDefined();
            expect(Reflect.getMetadata(PATH_METADATA, handler)).toBeDefined();
          });

          it('refuses a request with no identity', async () => {
            const controller = build(cls);
            const args = argsFor(cls, method, NO_IDENTITY);
            const refusal = await refusalOf(() => controller[method](...args));
            expect(
              refusal instanceof ForbiddenException ||
                refusal instanceof UnauthorizedException,
            ).toBe(true);
          });

          if (needsTenant) {
            it('answers 403 when the tenant is missing', async () => {
              const controller = build(cls);
              const args = argsFor(cls, method, NO_TENANT);
              const refusal = await refusalOf(() =>
                controller[method](...args),
              );
              expect(refusal).toBeInstanceOf(ForbiddenException);
            });
          }

          if (needsActor) {
            it('answers 401 when the actor is missing', async () => {
              const controller = build(cls);
              const args = argsFor(cls, method, NO_ACTOR);
              const refusal = await refusalOf(() =>
                controller[method](...args),
              );
              expect(refusal).toBeInstanceOf(UnauthorizedException);
            });
          }
        });
      }
    });
  }
});

describe('retired tvet legacy writes refuse every identity', () => {
  const IDENTITIES = [
    ['no identity', NO_IDENTITY],
    ['no tenant', NO_TENANT],
    ['no actor', NO_ACTOR],
    ['a full identity', { user: { sub: 'actor-1', tenant_id: 'tenant-1' } }],
  ] as const;
  for (const [cls, method, code] of RETIRED) {
    describe(`${cls.name}.${method}`, () => {
      it('is a routed handler', () => {
        const handler = cls.prototype[method];
        expect(Reflect.getMetadata(METHOD_METADATA, handler)).toBeDefined();
        expect(Reflect.getMetadata(PATH_METADATA, handler)).toBeDefined();
      });
      for (const [label, req] of IDENTITIES) {
        it(`refuses ${label} with 409 ${code} and reaches no dependency`, async () => {
          const controller = build(cls);
          const args = argsFor(cls, method, req);
          const refusal = await refusalOf(() => controller[method](...args));
          expect(refusal).toMatchObject({ status: 409, code });
        });
      }
    });
  }
});
