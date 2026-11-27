import { boundRefusals } from './typed-operation-intake.helper';

describe('typed operation bound refusals', () => {
  it('refuses a dependency whose version is empty', () => {
    expect(
      boundRefusals({
        dependency_versions: { grades: '' },
        payload: {},
      } as never),
    ).toContain('MISSING_VERSION');
  });
});
