import { TertiaryAttendanceActivationController } from './tertiary-attendance-activation.controller';
import { TertiaryAttendanceDecisionsController } from './tertiary-attendance-decisions.controller';
import { TertiaryAttendanceExceptionsController } from './tertiary-attendance-exceptions.controller';
import { TertiaryAttendanceNoticesController } from './tertiary-attendance-notices.controller';

/**
 * attendance-12, tertiary controllers (INV-CONTRACT-001, INV-CONTRACT-004):
 * every typed refusal a handler's own path can send, and that a service spec
 * already asserts, is declared in OpenAPI (on the handler or on its class).
 *
 * Where each status is asserted (all under backend/src/attendance):
 *   400 VALIDATION.FIELD_INVALID
 *     label pipe (method / operation params): tertiary-activation-evidence-record.service.spec
 *     evidence expiring before measurement: same spec, 'refuses evidence that expires...'
 *     eligibility record: tertiary-eligibility.service.spec 'rejects an OVERRIDE ...'
 *     exception request beyond policy: tertiary-exceptions.service.spec 'a request beyond the policy validity'
 *     exception decision refusal map: tertiary-exception-rules.helper.cov.spec
 *     excuse reason outside policy: tertiary-excuses.cov.spec; denominator effect: tertiary-excuse-read.helper.cov.spec
 *   404 exception request superseding an exception outside the leaf: tertiary-exceptions.service.spec
 *   409 notice withdrawal of a notice no longer ISSUED: tertiary-notices-lifecycle.service.spec
 */
type Controller = { prototype: object };

function documented(controller: Controller, handler: string): number[] {
  const read = (target: object): string[] =>
    Object.keys(Reflect.getMetadata('swagger/apiResponse', target) ?? {});
  const fromHandler = read(
    (controller.prototype as Record<string, object>)[handler],
  );
  return [...fromHandler, ...read(controller)].map(Number);
}

const A = TertiaryAttendanceActivationController;
const D = TertiaryAttendanceDecisionsController;
const E = TertiaryAttendanceExceptionsController;
const N = TertiaryAttendanceNoticesController;

describe('attendance-12 (tertiary): refusals the handler path sends are documented', () => {
  const cases: Array<[string, Controller, string, number[]]> = [
    [
      'POST capture-methods/:method/evidence',
      A,
      'recordMethodEvidence',
      [400, 403, 409],
    ],
    [
      'GET capture-methods/:method/activation',
      A,
      'methodActivation',
      [400, 403],
    ],
    [
      'GET boundary-cases/:operation/completeness',
      A,
      'boundaryCompleteness',
      [400, 403],
    ],
    ['POST eligibility-decisions', D, 'record', [400, 403, 409]],
    ['POST exceptions', E, 'requestException', [400, 403, 404, 409]],
    [
      'POST exceptions/:id/decision',
      E,
      'decideException',
      [400, 403, 404, 409],
    ],
    ['POST notices/:id/withdrawal', N, 'withdrawNotice', [403, 404, 409]],
    ['POST excuses', N, 'requestExcuse', [400, 403, 404, 409]],
    ['POST excuses/:id/decision', N, 'decideExcuse', [400, 403, 404, 409]],
  ];

  it.each(cases)(
    '%s documents its refusals',
    (_route, controller, handler, statuses) => {
      expect(documented(controller, handler)).toEqual(
        expect.arrayContaining(statuses),
      );
    },
  );

  it.each([
    [A, 'recordMethodEvidence'],
    [D, 'record'],
    [E, 'requestException'],
    [N, 'withdrawNotice'],
    [N, 'requestExcuse'],
  ] as Array<[Controller, string]>)(
    '%#: documenting a refusal keeps the documented 201',
    (controller, handler) => {
      expect(documented(controller, handler)).toContain(201);
    },
  );
});
