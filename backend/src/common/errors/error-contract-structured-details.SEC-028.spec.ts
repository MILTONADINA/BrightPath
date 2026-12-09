import { ErrorCode } from './error-codes';
import { registryEntryFor } from './error-contract.registry';
import { redactDetails } from './error-contract.redaction';

describe('SEC-028 registered typed details remain safe and compatible', () => {
  it.each([
    ErrorCode.VALIDATION_FIELD_REQUIRED,
    ErrorCode.VALIDATION_FIELD_INVALID,
    ErrorCode.VALIDATION_FIELD_UNKNOWN,
    ErrorCode.VALIDATION_FIELD_AUTHORITY_REJECTED,
    ErrorCode.VALIDATION_COLLECTION_TOO_LARGE,
    ErrorCode.VALIDATION_COMBINATION_INVALID,
  ])(
    '%s keeps issue metadata, bounds the list, redacts secrets and drops values',
    (code) => {
      const token = ['sk', 'live', 'Q1w2E3r4T5y6U7i8'].join('_');
      const issue = {
        path: 'email',
        code,
        constraint: 'isEmail',
        message: token,
        value: 'private@school.example',
        target: { password: 'never-return' },
      };
      const safe = redactDetails(
        { fields: Array.from({ length: 60 }, () => issue), secret: token },
        registryEntryFor(code),
      );
      expect(safe).toEqual({
        fields: Array.from({ length: 50 }, () => ({
          path: 'email',
          code,
          constraint: 'isEmail',
          message: '[redacted]',
        })),
      });
      expect(
        redactDetails(
          { fields: [{ path: 'x' }, null, 42, ['nested']] },
          registryEntryFor(code),
        ),
      ).toEqual({ fields: [] });
      expect(
        redactDetails(
          { fields: ['field'], other: 'no' },
          registryEntryFor(code),
        ),
      ).toEqual({ fields: ['field'] });
      expect(
        redactDetails({ fields: { value: 'no' } }, registryEntryFor(code)),
      ).toBeNull();
    },
  );

  it('the client-support projection retains its reviewed keys only', () => {
    const entry = registryEntryFor(ErrorCode.CLIENT_VERSION_UNSUPPORTED);
    expect(
      redactDetails(
        {
          retryable: false,
          safe_details: {
            minimum_supported_build: 100,
            update_target: '/',
            secret: 'no',
          },
        },
        entry,
      ),
    ).toEqual({
      retryable: false,
      safe_details: { minimum_supported_build: 100, update_target: '/' },
    });
    expect(
      redactDetails(
        {
          safe_details: { minimum_supported_build: null, update_target: null },
        },
        entry,
      ),
    ).toEqual({
      safe_details: { minimum_supported_build: null, update_target: null },
    });
    for (const raw of [
      null,
      [],
      'unsafe',
      { minimum_supported_build: 1.5, update_target: {} },
    ]) {
      expect(redactDetails({ safe_details: raw }, entry)).toBeNull();
    }
  });

  it('does not admit arbitrary objects under an unrelated fields key', () => {
    expect(
      redactDetails(
        { fields: [{ path: 'x', code: 'x', constraint: 'x', secret: 'no' }] },
        registryEntryFor(ErrorCode.SYNC_CONFLICT),
      ),
    ).toEqual({ fields: [] });
  });
});
