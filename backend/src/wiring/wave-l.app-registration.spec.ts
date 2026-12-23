import {
  APP_BOOT_PLACEHOLDERS,
  withPlaceholders,
} from './wave-l.globals.spec-helper';
import { WaveLWiringModule } from './wave-l.wiring.module';

describe('wave l application registration', () => {
  let restore: () => void;
  beforeAll(() => {
    restore = withPlaceholders(APP_BOOT_PLACEHOLDERS);
  });
  afterAll(() => restore());

  // Imported inside the test: AppModule validates its settings when loaded.
  it('AppModule imports the wave l aggregate module', async () => {
    const { AppModule } = await import('../app.module');
    expect(Reflect.getMetadata('imports', AppModule)).toContain(
      WaveLWiringModule,
    );
  }, 120_000);
});
