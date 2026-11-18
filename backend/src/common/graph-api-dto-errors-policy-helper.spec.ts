// Clause: INV-VERIFY-003 - every verdict below is asserted so it can fail.
import { evaluateApiDtoErrorsOperationPolicy } from './graph-api-dto-errors-policy-helper';
import { AUTHORITY_FIELD_DENYLIST_VERSION } from './validation/authority-field-denylist';

const complete = {
  operationId: 'op.example',
  takesBody: true,
  requestDto: 'CreateExampleDto',
  hasResponseSchema: true,
  authorityDenylistVersion: AUTHORITY_FIELD_DENYLIST_VERSION,
};

describe('BPB-API-DTO-ERRORS policy input', () => {
  it('BP-BLUEPRINT-0387-AC-001 rejects an input policy that omits a request DTO, a response schema or the authority-field denylist', () => {
    expect(evaluateApiDtoErrorsOperationPolicy(complete)).toEqual({
      admissible: true,
      violations: [],
    });
    expect(
      evaluateApiDtoErrorsOperationPolicy({ ...complete, requestDto: null })
        .violations,
    ).toEqual(['REQUEST_DTO_MISSING']);
    expect(
      evaluateApiDtoErrorsOperationPolicy({ ...complete, requestDto: 'any' })
        .violations,
    ).toEqual(['REQUEST_DTO_MISSING']);
    expect(
      evaluateApiDtoErrorsOperationPolicy({
        ...complete,
        hasResponseSchema: false,
      }).violations,
    ).toEqual(['RESPONSE_SCHEMA_MISSING']);
    expect(
      evaluateApiDtoErrorsOperationPolicy({
        ...complete,
        authorityDenylistVersion: undefined,
      }).violations,
    ).toEqual(['AUTHORITY_DENYLIST_MISSING']);
    expect(
      evaluateApiDtoErrorsOperationPolicy({
        ...complete,
        authorityDenylistVersion: AUTHORITY_FIELD_DENYLIST_VERSION + 1,
      }).violations,
    ).toEqual(['AUTHORITY_DENYLIST_STALE']);
    const none = evaluateApiDtoErrorsOperationPolicy({
      operationId: 'op.empty',
      takesBody: true,
      requestDto: undefined,
      hasResponseSchema: false,
      authorityDenylistVersion: null,
    });
    expect(none.admissible).toBe(false);
    expect(none.violations).toEqual([
      'REQUEST_DTO_MISSING',
      'RESPONSE_SCHEMA_MISSING',
      'AUTHORITY_DENYLIST_MISSING',
    ]);
  });

  it('FR-006 flags an operation whose body is not projected onto its response DTO', () => {
    expect(
      evaluateApiDtoErrorsOperationPolicy({
        ...complete,
        projectsResponse: false,
      }).violations,
    ).toEqual(['RESPONSE_NOT_PROJECTED']);
    expect(
      evaluateApiDtoErrorsOperationPolicy({
        ...complete,
        projectsResponse: true,
      }).admissible,
    ).toBe(true);
  });

  it('BP-BLUEPRINT-0387-AC-001 does not require a request DTO for a body-less operation', () => {
    expect(
      evaluateApiDtoErrorsOperationPolicy({
        ...complete,
        takesBody: false,
        requestDto: null,
      }).admissible,
    ).toBe(true);
  });
});
