import {
  DisabledRightsExportArtifactStore,
  DisabledRightsSourceInventory,
  UndecidedRightsExportCapabilityPolicy,
} from './rights-case-export-ports';

describe('release-1 rights export ports are undecided and fail closed', () => {
  it('the source inventory collects nothing (null means "not decided", never "empty")', async () => {
    await expect(
      new DisabledRightsSourceInventory().collect(),
    ).resolves.toBeNull();
  });

  it('the artifact store stores and opens nothing', async () => {
    const store = new DisabledRightsExportArtifactStore();
    await expect(store.put()).resolves.toBeNull();
    await expect(store.open()).resolves.toBeNull();
  });

  it('the capability policy has no decided lifetime', () => {
    expect(new UndecidedRightsExportCapabilityPolicy().lifetimeMs()).toBeNull();
  });
});
