import {
  UnconfiguredIssuerKeyring,
  issuancePayload,
} from './issued-document.ports';

describe('issued document ports', () => {
  it('refuses a key and binds the exact payload bytes', async () => {
    const ring = new UnconfiguredIssuerKeyring();
    await expect(ring.activeKey()).resolves.toBeNull();
    await expect(ring.verify()).resolves.toBe(false);
    expect(
      issuancePayload({
        id: 'doc-1',
        tenant_id: 'tenant-1',
        artifact_digest: 'a',
        source_digest: null,
        template_version: 'v1',
      }).toString('utf8'),
    ).toBe('tenant-1\ndoc-1\na\n\nv1');
  });
});
