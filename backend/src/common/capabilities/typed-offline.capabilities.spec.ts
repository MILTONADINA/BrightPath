import {
  TYPED_OFFLINE_CAPABILITIES,
  hasTypedOfflineCapability,
} from './typed-offline.capabilities';

describe('FR-015 typed-offline capabilities are deny-by-default', () => {
  it.each(['platform_admin', 'admin', 'super_admin', 'teacher'])(
    'FR-015 %s holds no release-control capability',
    (role) => {
      expect(Array.from(TYPED_OFFLINE_CAPABILITIES).length).toBeGreaterThan(0);
      for (const capability of TYPED_OFFLINE_CAPABILITIES)
        expect(hasTypedOfflineCapability(role, capability)).toBe(false);
    },
  );
});
