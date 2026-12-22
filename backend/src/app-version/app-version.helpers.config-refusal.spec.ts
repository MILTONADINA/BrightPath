import { ConfigService } from '@nestjs/config';
import { APP_VERSION_PLATFORMS, getVersionConfig } from './app-version.helpers';

describe('F-030/F-031 version and listing configuration refusal', () => {
  for (const platform of APP_VERSION_PLATFORMS) {
    const prefix = `APP_VERSION_${platform.toUpperCase()}`;
    const store = `APP_STORE_URL_${platform.toUpperCase()}`;
    const values = {
      [`${prefix}_CURRENT`]: '2.0.0',
      [`${prefix}_MINIMUM`]: '1.0.0',
      [store]: 'https://listing.example.test/app',
    };
    for (const name of [`${prefix}_CURRENT`, `${prefix}_MINIMUM`, store]) {
      it.each([undefined, '', '  \t'])(
        `${platform} refuses missing ${name} (%p)`,
        (value) => {
          expect(() =>
            getVersionConfig(
              new ConfigService({ ...values, [name]: value }),
              platform,
            ),
          ).toThrow(name);
        },
      );
    }
    it(`${platform} preserves an explicit policy`, () => {
      expect(getVersionConfig(new ConfigService(values), platform)).toEqual({
        currentVersion: '2.0.0',
        minimumVersion: '1.0.0',
        updateUrl: 'https://listing.example.test/app',
      });
    });
  }
});
