import { DECORATORS } from '@nestjs/swagger';
import { GradesRevisionController } from './grades-revision.controller';
import { GradeRevisionResponseDto } from './dto/grade-revision-response.dto';

/**
 * INV-CONTRACT-023: every successful grade-revision operation must publish a
 * concrete response schema, or generated clients cannot consume it. This pins
 * the response DTO each 2xx handler documents.
 */
function successResponse(handler: string, status: '200' | '201') {
  const method = Reflect.get(
    GradesRevisionController.prototype,
    handler,
  ) as object;
  const responses = Reflect.getMetadata(DECORATORS.API_RESPONSE, method);
  return responses?.[status] as
    { type?: unknown; isArray?: boolean } | undefined;
}

describe('grade revision Swagger response contracts', () => {
  it('documents the requestRevision 201 body as GradeRevisionResponseDto', () => {
    const response = successResponse('requestRevision', '201');
    expect(response?.type).toBe(GradeRevisionResponseDto);
    expect(response?.isArray).toBeFalsy();
  });

  it('documents the listRevisions 200 body as an array of GradeRevisionResponseDto', () => {
    const response = successResponse('listRevisions', '200');
    expect(response?.type).toBe(GradeRevisionResponseDto);
    expect(response?.isArray).toBe(true);
  });

  it('documents the decideRevision 200 body as GradeRevisionResponseDto', () => {
    const response = successResponse('decideRevision', '200');
    expect(response?.type).toBe(GradeRevisionResponseDto);
    expect(response?.isArray).toBeFalsy();
  });
});

/** Error statuses each handler can return; the service specs pin these behaviours. */
function documentedStatuses(handler: string): string[] {
  const method = Reflect.get(
    GradesRevisionController.prototype,
    handler,
  ) as object;
  const responses = Reflect.getMetadata(
    DECORATORS.API_RESPONSE,
    method,
  ) as Record<string, unknown>;
  return Object.keys(responses).sort();
}

describe('grade revision Swagger error contracts', () => {
  it('documents 400, 404 and 409 on requestRevision', () => {
    expect(documentedStatuses('requestRevision')).toEqual(
      expect.arrayContaining(['400', '404', '409']),
    );
  });

  it('documents 400 and 404 on listRevisions', () => {
    expect(documentedStatuses('listRevisions')).toEqual(
      expect.arrayContaining(['400', '404']),
    );
  });

  it('documents 400, 404 and 409 on decideRevision', () => {
    expect(documentedStatuses('decideRevision')).toEqual(
      expect.arrayContaining(['400', '404', '409']),
    );
  });
});
