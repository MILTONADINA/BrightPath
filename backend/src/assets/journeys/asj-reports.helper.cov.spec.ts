import { ErrorCode } from '../../common/errors/error-codes';
import { parseAsOf } from './asj-reports.helper';

describe('as-of parser', () => {
  it('rejects a value that is not a date', () => {
    expect(() => parseAsOf('not-a-date', new Date())).toThrow(
      expect.objectContaining({ code: ErrorCode.VALIDATION_FIELD_INVALID }),
    );
  });
});
