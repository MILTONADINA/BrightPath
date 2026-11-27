import 'reflect-metadata';
import { ErrorCode, ERROR_STATUS_MAP } from '../common/errors/error-codes';
import { AlumniController } from './alumni.controller';

/**
 * Legacy-writer disposition (spec API Requirements, O-48-6): every replaced
 * writer answers the single registered disabled response before any domain
 * read, and is never left reachable beside the new path.
 */

const ID = '11111111-1111-4111-8111-111111111111';

function service() {
  return new Proxy({} as Record<string, jest.Mock>, {
    get: (target, prop: string) =>
      (target[prop] ??= jest.fn(async () => ({ id: ID }))),
  });
}

function disabledCode(fn: () => unknown): string {
  try {
    fn();
  } catch (error) {
    const response = error as {
      getResponse(): { code: string };
      getStatus(): number;
    };
    expect(response.getStatus()).toBe(
      ERROR_STATUS_MAP[ErrorCode.RELEASE_OPERATION_DISABLED],
    );
    return response.getResponse().code;
  }
  throw new Error('expected the disabled response');
}

const summaryOf = (proto: object, method: string): string =>
  (
    Reflect.getMetadata(
      'swagger/apiOperation',
      (proto as Record<string, object>)[method],
    ) as { summary: string }
  ).summary;

describe('FR-002 legacy profile writers create no searchable profile', () => {
  it('POST /alumni (createAlumni) answers RELEASE.OPERATION.DISABLED and never reaches the service', () => {
    const svc = service();
    const controller = new AlumniController(svc as never);
    expect(
      disabledCode(() =>
        (controller.createAlumni as (d: unknown) => unknown)({
          firstName: 'A',
        }),
      ),
    ).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
    expect(svc.createAlumni).not.toHaveBeenCalled();
    expect(summaryOf(AlumniController.prototype, 'createAlumni')).toMatch(
      /^Disabled \(FR-002\)/,
    );
  });

  it('POST /alumni/convert/:studentId stays disabled', () => {
    const svc = service();
    const controller = new AlumniController(svc as never);
    expect(
      disabledCode(() => controller.convertToAlumni(ID, {} as never)),
    ).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
    expect(svc.convertToAlumni).not.toHaveBeenCalled();
  });
});

// FR-008/FR-011 (feature 48): the legacy AlumniEventsController writers were
// disabled here; feature 46 (BPB-ALUMNI-EVENT-MODEL) removed that controller
// entirely, so /alumni/events* is owned by the versioned event model and the
// legacy-writer disposition is covered by feature 46's FR-008/FR-009 specs.
