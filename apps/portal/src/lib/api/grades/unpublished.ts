/**
 * PG-90-1: the refusal of a grades wrapper whose operation backend/openapi.json
 * does not publish. Nothing is sent, and no empty result stands in for an answer.
 * Whether that product is enabled, reused or retired is an owner decision.
 */
export const GRADES_OPERATION_NOT_PUBLISHED = 'GRADES.OPERATION_NOT_PUBLISHED';

export class GradesOperationNotPublishedError extends Error {
  readonly code = GRADES_OPERATION_NOT_PUBLISHED;

  constructor() {
    super('This grades operation is not available.');
    this.name = 'GradesOperationNotPublishedError';
  }
}

export function refuseUnpublished(): Promise<never> {
  return Promise.reject(new GradesOperationNotPublishedError());
}
