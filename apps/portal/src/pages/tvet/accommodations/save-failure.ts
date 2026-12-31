/**
 * A lost answer, a timeout or a server error may still have recorded the save,
 * so only a refusal the server answered is stated as not saved.
 */
import {
  describeCompetencyRefusal,
  NOT_CONFIRMED_COPY,
} from '../competency-attempts/competency-copy';
import { competencyHttpStatus } from '../competency-attempts/competency-contract';

export function saveFailureMessage(error: unknown): string {
  const status = competencyHttpStatus(error);
  if (status === undefined || status === 408 || status >= 500) return NOT_CONFIRMED_COPY;
  return describeCompetencyRefusal(error).message;
}
