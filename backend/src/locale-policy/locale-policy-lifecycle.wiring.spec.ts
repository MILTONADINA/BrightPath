/**
 * Feature 24 LC-002 wiring: the three lifecycle controllers resolve from their
 * feature module and every route refuses in a release runtime.
 */
import {
  compileWiring,
  releaseRefusals,
} from '../institution-rules/wave-wiring.spec-helper';
import { LocalePolicyJurisdictionLifecycleController } from './locale-policy-jurisdiction-lifecycle.controller';
import { LocalePolicyLegalHoldController } from './locale-policy-legal-hold.controller';
import { LocalePolicyLifecycleModule } from './locale-policy-lifecycle.module';
import { LocalePolicyVariantLifecycleController } from './locale-policy-variant-lifecycle.controller';

describe('feature 24 lifecycle module wiring', () => {
  it.each([
    LocalePolicyVariantLifecycleController,
    LocalePolicyJurisdictionLifecycleController,
    LocalePolicyLegalHoldController,
  ])(
    'resolves %p and refuses its routes in a release runtime',
    async (type) => {
      const { resolve, app } = await compileWiring(
        LocalePolicyLifecycleModule,
        {},
      );
      await expect(resolve<object>(type)).resolves.toBeInstanceOf(type);
      const statuses = Object.values(releaseRefusals(type));
      expect(statuses.length).toBeGreaterThan(0);
      expect(new Set(statuses)).toEqual(new Set([503]));
      await app.close();
    },
  );
});
