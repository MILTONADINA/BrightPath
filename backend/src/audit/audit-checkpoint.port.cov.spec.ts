import {
  AuditCheckpointUnavailableError,
  hmacAuditCheckpointSigner,
  unavailableAuditCheckpointMirror,
  unavailableAuditCheckpointSigner,
} from './audit-checkpoint.port';

describe('audit checkpoint custody defaults fail closed', () => {
  it('unavailable signer refuses to sign and never verifies', () => {
    expect(unavailableAuditCheckpointSigner.keyRef).toBeNull();
    expect(() => unavailableAuditCheckpointSigner.sign('x')).toThrow(
      AuditCheckpointUnavailableError,
    );
    expect(unavailableAuditCheckpointSigner.verify('x', 'sig')).toBe(false);
  });

  it('unavailable mirror rejects put and get', async () => {
    await expect(
      unavailableAuditCheckpointMirror.put('s', 1, 'doc'),
    ).rejects.toThrow('Audit checkpoint custody is not configured');
    await expect(
      unavailableAuditCheckpointMirror.get('s', 1),
    ).rejects.toBeInstanceOf(AuditCheckpointUnavailableError);
    expect(new AuditCheckpointUnavailableError().name).toBe(
      'AuditCheckpointUnavailableError',
    );
  });

  it('hmac signer signs deterministically and verifies only the exact signature', () => {
    const signer = hmacAuditCheckpointSigner('k1', Buffer.from('secret-key'));
    const sig = signer.sign('payload');
    expect(signer.keyRef).toBe('k1');
    expect(sig).toMatch(/^[0-9a-f]{64}$/);
    expect(signer.sign('payload')).toBe(sig);
    expect(signer.verify('payload', sig)).toBe(true);
    expect(signer.verify('other', sig)).toBe(false);
    expect(signer.verify('payload', 'short')).toBe(false);
    expect(signer.verify('payload', undefined as unknown as string)).toBe(
      false,
    );
    const other = hmacAuditCheckpointSigner('k2', Buffer.from('different'));
    expect(other.verify('payload', sig)).toBe(false);
  });
});
