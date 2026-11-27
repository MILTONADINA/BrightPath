import { DomainException } from './errors/domain.exception';
import {
  parseDepartmentAcceptanceArgs,
  runDepartmentAcceptanceCli,
  runDepartmentAcceptanceReport,
} from './graph-department-acceptance-report-runner';

describe('department acceptance runner argument and error handling', () => {
  it('refuses an inline flag whose value is empty', () => {
    expect(() => parseDepartmentAcceptanceArgs(['--rows='])).toThrow(
      DomainException,
    );
    expect(() => parseDepartmentAcceptanceArgs(['--evidence='])).toThrow(
      'needs a value',
    );
  });

  it('parses a positive page number and refuses a non-positive one', () => {
    expect(parseDepartmentAcceptanceArgs(['--page=3'])).toMatchObject({
      page: 3,
    });
    expect(parseDepartmentAcceptanceArgs(['--page', '2'])).toMatchObject({
      page: 2,
    });
    expect(() => parseDepartmentAcceptanceArgs(['--page=0'])).toThrow(
      '--page must be a positive integer',
    );
  });

  it('does not swallow an unexpected failure as malformed input', () => {
    expect(() =>
      runDepartmentAcceptanceReport({
        registerCsv: null as never,
        rowsJson: null,
        evidenceJson: null,
        mode: 'blocking',
      }),
    ).toThrow(TypeError);
    expect(() => runDepartmentAcceptanceCli([5 as never], () => '')).toThrow(
      TypeError,
    );
  });
});
