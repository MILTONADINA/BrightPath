import { AppVersionModule } from './app-version.module';
import { AppVersionController } from './app-version.controller';

describe('AppVersionModule', () => {
  // G6.4: the module's wiring, not its existence.
  it('mounts only the version-check controller and no providers', () => {
    expect(Reflect.getMetadata('controllers', AppVersionModule)).toEqual([
      AppVersionController,
    ]);
    expect(Reflect.getMetadata('providers', AppVersionModule)).toBeUndefined();
  });
});
