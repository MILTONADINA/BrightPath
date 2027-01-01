import { isProvenNoEffect } from '../../common/errors/proven-no-effect-conflict.exception';
import { deny, missing, refuse } from './lms-governed-refusal';

const thrown = (raise: () => never): unknown => {
  try {
    return raise();
  } catch (error) {
    return error;
  }
};

/** Every refusal is raised before the first write, so the intent stays free. */
describe('governed record refusals', () => {
  it.each([
    ['conflict', () => refuse('LMS.GOVERNED.BASE_VERSION_STALE')],
    ['denial', () => deny('LMS.GOVERNED.APPROVER_NOT_NAMED')],
    ['not found', () => missing()],
  ])('a %s carries the proven-no-effect marker', (_label, raise) => {
    expect(isProvenNoEffect(thrown(raise))).toBe(true);
  });
});
