import {
  createHash,
  generateKeyPairSync,
  KeyObject,
  sign as cryptoSign,
} from 'crypto';
import {
  canonicalJson,
  parseKeyRegistry,
  ReleaseKeyEntry,
  ReleaseKeyRegistry,
  ReleaseManifestBody,
  releaseManifestSigningBytes,
} from './release-manifest-schema';
import {
  ReleaseManifestVerifyInput,
  verifyReleaseManifest,
} from './release-manifest-verifier';

// Test-only keys are generated in-process on every run; no private key is
// committed and no key material is read from the repository or environment.
interface TestKey {
  key_id: string;
  privateKey: KeyObject;
  entry: ReleaseKeyEntry;
}

const NOW = new Date('2026-11-10T12:00:00.000Z');
const PREV = 'c'.repeat(64);
const hex = (char: string) => char.repeat(64);

function makeKey(
  key_id: string,
  overrides: Partial<ReleaseKeyEntry> = {},
): TestKey {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  return {
    key_id,
    privateKey,
    entry: {
      key_id,
      algorithm: 'Ed25519',
      public_key: publicKey
        .export({ type: 'spki', format: 'der' })
        .toString('base64'),
      roles: ['release-approver'],
      status: 'active',
      not_before: '2026-01-01T00:00:00.000Z',
      not_after: '2027-01-01T00:00:00.000Z',
      ...overrides,
    },
  };
}

function registryOf(keys: TestKey[], required = 2): ReleaseKeyRegistry {
  return {
    schema_version: '1',
    quorum: { role: 'release-approver', required },
    keys: keys.map((key) => key.entry),
  };
}

function bodyOf(
  overrides: Partial<ReleaseManifestBody> = {},
): ReleaseManifestBody {
  return {
    schema_version: '1',
    manifest_id: 'manifest-0005',
    sequence: 5,
    predecessor_digest: PREV,
    environment: 'staging',
    not_before: '2026-11-01T00:00:00.000Z',
    not_after: '2026-12-01T00:00:00.000Z',
    artifact_set_digest: hex('a'),
    catalogue_digest: hex('b'),
    operations: ['OP.ALPHA', 'OP.BETA'],
    ...overrides,
  };
}

function withoutField(
  envelope: object,
  field: string,
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(envelope).filter(([key]) => key !== field),
  );
}

function signedBy(
  body: ReleaseManifestBody,
  signers: Array<{ key_id: string; privateKey: KeyObject }>,
) {
  const payload = releaseManifestSigningBytes(body);
  return {
    ...body,
    signatures: signers.map((signer) => ({
      key_id: signer.key_id,
      algorithm: 'Ed25519',
      signature: cryptoSign(null, payload, signer.privateKey).toString(
        'base64',
      ),
    })),
  };
}

describe('release manifest verifier (BP-RELEASE-TRUST-001, FR-005)', () => {
  const k1 = makeKey('approver-1');
  const k2 = makeKey('approver-2');
  const k3 = makeKey('approver-3');
  const registry: ReleaseKeyRegistry = registryOf([k1, k2, k3]);

  function input(
    envelope: unknown,
    overrides: Partial<ReleaseManifestVerifyInput> = {},
  ): ReleaseManifestVerifyInput {
    return {
      envelope,
      registry,
      expectedEnvironment: 'staging',
      now: NOW,
      lastAdmitted: { sequence: 4, digest: PREV },
      operationCatalogue: new Set(['OP.ALPHA', 'OP.BETA', 'OP.GAMMA']),
      provenance: { ancestry_verified: true, build_receipt_verified: true },
      ...overrides,
    };
  }

  function codesOf(
    verdict: ReturnType<typeof verifyReleaseManifest>,
  ): string[] {
    if (verdict.admitted) return [];
    return verdict.findings.map((finding) => finding.code);
  }

  describe('admission of a correctly signed manifest', () => {
    it('admits a manifest signed by a quorum of registered approvers', () => {
      const body = bodyOf();
      const verdict = verifyReleaseManifest(input(signedBy(body, [k1, k2])));
      expect(verdict).toEqual({
        admitted: true,
        manifest_digest: createHash('sha256')
          .update(releaseManifestSigningBytes(body))
          .digest('hex'),
        sequence: 5,
        signers: ['approver-1', 'approver-2'],
      });
    });

    it('admits with more valid signatures than the quorum requires', () => {
      const verdict = verifyReleaseManifest(
        input(signedBy(bodyOf(), [k1, k2, k3])),
      );
      expect(verdict.admitted).toBe(true);
      if (verdict.admitted) expect(verdict.signers).toHaveLength(3);
    });

    it('admits genesis when there is no predecessor and the predecessor is null', () => {
      const body = bodyOf({ predecessor_digest: null, sequence: 1 });
      const verdict = verifyReleaseManifest(
        input(signedBy(body, [k1, k2]), { lastAdmitted: null }),
      );
      expect(verdict.admitted).toBe(true);
    });

    it('admits a gapped but strictly increasing sequence', () => {
      const body = bodyOf({ sequence: 9 });
      expect(
        verifyReleaseManifest(input(signedBy(body, [k1, k2]))).admitted,
      ).toBe(true);
    });

    it('treats a skipped operation catalogue as no catalogue check', () => {
      const body = bodyOf({ operations: ['OP.ANYTHING'] });
      const verdict = verifyReleaseManifest(
        input(signedBy(body, [k1, k2]), { operationCatalogue: undefined }),
      );
      expect(verdict.admitted).toBe(true);
    });

    it('changes the manifest digest when any signed field changes', () => {
      const first = verifyReleaseManifest(input(signedBy(bodyOf(), [k1, k2])));
      const second = verifyReleaseManifest(
        input(signedBy(bodyOf({ artifact_set_digest: hex('d') }), [k1, k2])),
      );
      expect(first.admitted && second.admitted).toBe(true);
      if (first.admitted && second.admitted)
        expect(first.manifest_digest).not.toBe(second.manifest_digest);
    });
  });

  describe('signing key denials', () => {
    it('denies an unknown key (key_id absent from the pinned registry)', () => {
      const ghost = makeKey('ghost');
      const verdict = verifyReleaseManifest(
        input(signedBy(bodyOf(), [k1, ghost])),
      );
      expect(codesOf(verdict)).toEqual([
        'RELEASE.KEY.UNKNOWN',
        'RELEASE.QUORUM.INSUFFICIENT',
      ]);
    });

    it('denies a wrong key: a registered key_id whose signature does not verify', () => {
      const body = bodyOf();
      const forged = makeKey('approver-2');
      const envelope = signedBy(body, [k1]);
      envelope.signatures.push({
        key_id: 'approver-2',
        algorithm: 'Ed25519',
        signature: cryptoSign(
          null,
          releaseManifestSigningBytes(body),
          forged.privateKey,
        ).toString('base64'),
      });
      expect(codesOf(verifyReleaseManifest(input(envelope)))).toEqual([
        'RELEASE.SIGNATURE.INVALID',
        'RELEASE.QUORUM.INSUFFICIENT',
      ]);
    });

    it('denies a revoked key even when the remaining signatures meet quorum', () => {
      const revoked = makeKey('approver-4', { status: 'revoked' });
      const reg = registryOf([k1, k2, revoked]);
      const verdict = verifyReleaseManifest(
        input(signedBy(bodyOf(), [k1, k2, revoked]), { registry: reg }),
      );
      expect(codesOf(verdict)).toEqual(['RELEASE.KEY.REVOKED']);
    });

    it('denies an expired key', () => {
      const expired = makeKey('approver-5', {
        not_after: '2026-11-05T00:00:00.000Z',
      });
      const reg = registryOf([k1, expired]);
      const verdict = verifyReleaseManifest(
        input(signedBy(bodyOf(), [k1, expired]), { registry: reg }),
      );
      expect(codesOf(verdict)).toEqual([
        'RELEASE.KEY.EXPIRED',
        'RELEASE.QUORUM.INSUFFICIENT',
      ]);
    });

    it('denies a key used before its validity starts', () => {
      const future = makeKey('approver-6', {
        not_before: '2026-11-20T00:00:00.000Z',
      });
      const reg = registryOf([k1, future]);
      const verdict = verifyReleaseManifest(
        input(signedBy(bodyOf(), [k1, future]), { registry: reg }),
      );
      expect(codesOf(verdict)).toEqual([
        'RELEASE.KEY.NOT_YET_VALID',
        'RELEASE.QUORUM.INSUFFICIENT',
      ]);
    });

    it('denies a registered key that does not hold the quorum role', () => {
      const auditor = makeKey('auditor-1', { roles: ['auditor'] });
      const reg = registryOf([k1, auditor]);
      const verdict = verifyReleaseManifest(
        input(signedBy(bodyOf(), [k1, auditor]), { registry: reg }),
      );
      expect(codesOf(verdict)).toEqual([
        'RELEASE.KEY.ROLE_NOT_PERMITTED',
        'RELEASE.QUORUM.INSUFFICIENT',
      ]);
    });

    it('denies a self-supplied key smuggled into the envelope', () => {
      const envelope = {
        ...signedBy(bodyOf(), [k1, k2]),
        public_key: k3.entry.public_key,
      };
      expect(codesOf(verifyReleaseManifest(input(envelope)))).toEqual([
        'RELEASE.MANIFEST.SCHEMA_INVALID',
      ]);
    });

    it('denies a self-supplied key inside a signature entry', () => {
      const envelope = signedBy(bodyOf(), [k1, k2]);
      const tampered = {
        ...envelope,
        signatures: [
          { ...envelope.signatures[0], public_key: k3.entry.public_key },
          envelope.signatures[1],
        ],
      };
      expect(codesOf(verifyReleaseManifest(input(tampered)))).toEqual([
        'RELEASE.MANIFEST.SCHEMA_INVALID',
      ]);
    });

    it('denies the same key signing twice (conflicting quorum)', () => {
      const envelope = signedBy(bodyOf(), [k1, k1, k2]);
      expect(codesOf(verifyReleaseManifest(input(envelope)))).toEqual([
        'RELEASE.SIGNATURE.DUPLICATE_KEY',
      ]);
    });

    it('denies conflicting signatures over different bytes', () => {
      const envelope = signedBy(bodyOf(), [k1]);
      const other = signedBy(bodyOf({ operations: ['OP.BETA'] }), [k2]);
      const conflicting = {
        ...envelope,
        signatures: [envelope.signatures[0], other.signatures[0]],
      };
      expect(codesOf(verifyReleaseManifest(input(conflicting)))).toEqual([
        'RELEASE.SIGNATURE.INVALID',
        'RELEASE.QUORUM.INSUFFICIENT',
      ]);
    });

    it('denies a signature over a tampered body', () => {
      const envelope = signedBy(bodyOf(), [k1, k2]);
      const tampered = {
        ...envelope,
        environment: 'staging',
        not_after: '2026-12-02T00:00:00.000Z',
      };
      expect(codesOf(verifyReleaseManifest(input(tampered)))).toEqual([
        'RELEASE.SIGNATURE.INVALID',
        'RELEASE.SIGNATURE.INVALID',
        'RELEASE.QUORUM.INSUFFICIENT',
      ]);
    });
  });

  describe('quorum', () => {
    it('denies when fewer valid signers than required sign', () => {
      expect(
        codesOf(verifyReleaseManifest(input(signedBy(bodyOf(), [k1])))),
      ).toEqual(['RELEASE.QUORUM.INSUFFICIENT']);
    });

    it('denies a manifest with no signatures', () => {
      const envelope = { ...bodyOf(), signatures: [] };
      expect(codesOf(verifyReleaseManifest(input(envelope)))).toEqual([
        'RELEASE.MANIFEST.SCHEMA_INVALID',
      ]);
    });
  });

  describe('sequence and ancestry', () => {
    it('denies a replay of the last admitted sequence', () => {
      const body = bodyOf({ sequence: 4, predecessor_digest: PREV });
      expect(
        codesOf(verifyReleaseManifest(input(signedBy(body, [k1, k2])))),
      ).toEqual(['RELEASE.SEQUENCE.REPLAY']);
    });

    it('denies an older sequence number', () => {
      const body = bodyOf({ sequence: 2 });
      expect(
        codesOf(verifyReleaseManifest(input(signedBy(body, [k1, k2])))),
      ).toEqual(['RELEASE.SEQUENCE.REPLAY']);
    });

    it('denies a predecessor digest that does not match the last admitted manifest', () => {
      const body = bodyOf({ predecessor_digest: hex('e') });
      expect(
        codesOf(verifyReleaseManifest(input(signedBy(body, [k1, k2])))),
      ).toEqual(['RELEASE.PROVENANCE.BROKEN']);
    });

    it('denies a non-null predecessor at genesis', () => {
      const body = bodyOf({ predecessor_digest: PREV, sequence: 1 });
      expect(
        codesOf(
          verifyReleaseManifest(
            input(signedBy(body, [k1, k2]), { lastAdmitted: null }),
          ),
        ),
      ).toEqual(['RELEASE.PROVENANCE.BROKEN']);
    });

    it('denies when dev-to-main ancestry was not verified by the caller', () => {
      const verdict = verifyReleaseManifest(
        input(signedBy(bodyOf(), [k1, k2]), {
          provenance: {
            ancestry_verified: false,
            build_receipt_verified: true,
          },
        }),
      );
      expect(codesOf(verdict)).toEqual(['RELEASE.PROVENANCE.BROKEN']);
    });

    it('denies when the build/CI receipt was not verified by the caller', () => {
      const verdict = verifyReleaseManifest(
        input(signedBy(bodyOf(), [k1, k2]), {
          provenance: {
            ancestry_verified: true,
            build_receipt_verified: false,
          },
        }),
      );
      expect(codesOf(verdict)).toEqual(['RELEASE.PROVENANCE.BROKEN']);
    });
  });

  describe('environment and window', () => {
    it('denies a manifest for a different environment', () => {
      const verdict = verifyReleaseManifest(
        input(signedBy(bodyOf(), [k1, k2]), {
          expectedEnvironment: 'production',
        }),
      );
      expect(codesOf(verdict)).toEqual(['RELEASE.ENVIRONMENT.MISMATCH']);
    });

    it('denies before the manifest window opens', () => {
      const verdict = verifyReleaseManifest(
        input(signedBy(bodyOf(), [k1, k2]), {
          now: new Date('2026-10-31T23:59:59.000Z'),
        }),
      );
      expect(codesOf(verdict)).toEqual(['RELEASE.WINDOW.NOT_YET_VALID']);
    });

    it('denies at and after the manifest window closes', () => {
      const verdict = verifyReleaseManifest(
        input(signedBy(bodyOf(), [k1, k2]), {
          now: new Date('2026-12-01T00:00:00.000Z'),
        }),
      );
      expect(codesOf(verdict)).toEqual(['RELEASE.WINDOW.EXPIRED']);
    });
  });

  describe('operation catalogue', () => {
    it('denies a duplicated operation id', () => {
      const body = bodyOf({ operations: ['OP.ALPHA', 'OP.ALPHA'] });
      expect(
        codesOf(verifyReleaseManifest(input(signedBy(body, [k1, k2])))),
      ).toEqual(['RELEASE.OPERATION.DUPLICATE']);
    });

    it('denies an operation absent from the catalogue', () => {
      const body = bodyOf({ operations: ['OP.ALPHA', 'OP.UNLISTED'] });
      const verdict = verifyReleaseManifest(input(signedBy(body, [k1, k2])));
      expect(verdict.admitted).toBe(false);
      if (!verdict.admitted) {
        expect(verdict.findings).toEqual([
          { code: 'RELEASE.OPERATION.UNCATALOGUED', detail: 'operations[1]' },
        ]);
      }
    });
  });

  describe('strict schema', () => {
    const valid = () => signedBy(bodyOf(), [k1, k2]);

    it.each([
      ['a non-object envelope', null],
      ['an array envelope', []],
      ['an unknown top-level field', { ...valid(), extra: true }],
      ['a missing required field', withoutField(valid(), 'environment')],
      ['an unsupported schema version', { ...valid(), schema_version: '2' }],
      ['a zero sequence', { ...valid(), sequence: 0 }],
      ['a fractional sequence', { ...valid(), sequence: 5.5 }],
      [
        'an uppercase digest',
        { ...valid(), artifact_set_digest: 'A'.repeat(64) },
      ],
      [
        'a predecessor digest of the wrong length',
        { ...valid(), predecessor_digest: 'c'.repeat(10) },
      ],
      [
        'a timestamp without a Z suffix',
        { ...valid(), not_before: '2026-11-01T00:00:00.000' },
      ],
      [
        'a window that ends before it starts',
        { ...valid(), not_after: '2026-10-01T00:00:00.000Z' },
      ],
      ['an empty operation list', { ...valid(), operations: [] }],
      ['an operation id with spaces', { ...valid(), operations: ['OP ALPHA'] }],
      [
        'an unknown signature algorithm',
        {
          ...valid(),
          signatures: [{ ...valid().signatures[0], algorithm: 'RS256' }],
        },
      ],
      [
        'a signature that is not 64 Ed25519 bytes',
        {
          ...valid(),
          signatures: [{ ...valid().signatures[0], signature: 'AAAA' }],
        },
      ],
      ['an empty signature list', { ...valid(), signatures: [] }],
      [
        'a signature entry with an unknown field',
        { ...valid(), signatures: [{ ...valid().signatures[0], role: 'x' }] },
      ],
      ['a non-object signature entry', { ...valid(), signatures: ['sig'] }],
    ])('denies %s', (_label, envelope) => {
      expect(codesOf(verifyReleaseManifest(input(envelope)))).toEqual([
        'RELEASE.MANIFEST.SCHEMA_INVALID',
      ]);
    });
  });

  describe('multiple findings', () => {
    it('reports every independent denial rather than the first one', () => {
      const revoked = makeKey('approver-7', { status: 'revoked' });
      const reg = registryOf([k1, revoked]);
      const body = bodyOf({ sequence: 2, environment: 'production' });
      const verdict = verifyReleaseManifest(
        input(signedBy(body, [k1, revoked]), { registry: reg }),
      );
      expect(codesOf(verdict)).toEqual([
        'RELEASE.KEY.REVOKED',
        'RELEASE.QUORUM.INSUFFICIENT',
        'RELEASE.SEQUENCE.REPLAY',
        'RELEASE.ENVIRONMENT.MISMATCH',
      ]);
    });
  });

  describe('canonical bytes', () => {
    it('sorts object keys recursively and is independent of insertion order', () => {
      expect(canonicalJson({ b: 1, a: [{ d: 1, c: 2 }] })).toBe(
        '{"a":[{"c":2,"d":1}],"b":1}',
      );
      expect(canonicalJson({ a: 1, b: 2 })).toBe(canonicalJson({ b: 2, a: 1 }));
    });

    it('serializes scalars and null', () => {
      expect(canonicalJson(null)).toBe('null');
      expect(canonicalJson('x')).toBe('"x"');
    });
  });

  describe('pinned registry parsing', () => {
    const entryOf = (key: TestKey) => ({ ...key.entry });

    it('accepts a well-formed registry', () => {
      expect(parseKeyRegistry(registryOf([k1, k2])).ok).toBe(true);
    });

    it('rejects a registry with an unknown top-level field', () => {
      expect(parseKeyRegistry({ ...registryOf([k1]), trusted: true }).ok).toBe(
        false,
      );
    });

    it('rejects a quorum of zero', () => {
      expect(parseKeyRegistry(registryOf([k1], 0)).ok).toBe(false);
    });

    it('rejects a quorum with an unknown field', () => {
      const raw = {
        ...registryOf([k1]),
        quorum: { role: 'release-approver', required: 1, extra: 1 },
      };
      expect(parseKeyRegistry(raw).ok).toBe(false);
    });

    it('rejects a key that is not an Ed25519 public key', () => {
      const x25519 = generateKeyPairSync('x25519')
        .publicKey.export({ type: 'spki', format: 'der' })
        .toString('base64');
      const raw = registryOf([k1]);
      raw.keys = [{ ...entryOf(k1), public_key: x25519 }];
      expect(parseKeyRegistry(raw).ok).toBe(false);
    });

    it('rejects a key whose public material is not base64 DER', () => {
      const raw = registryOf([k1]);
      raw.keys = [{ ...entryOf(k1), public_key: 'not-a-key' }];
      expect(parseKeyRegistry(raw).ok).toBe(false);
    });

    it('rejects a duplicate key_id in the registry', () => {
      expect(parseKeyRegistry(registryOf([k1, k1])).ok).toBe(false);
    });

    it('rejects a key with no roles, an unknown status or a bad validity order', () => {
      const base = registryOf([k1]);
      expect(
        parseKeyRegistry({ ...base, keys: [{ ...entryOf(k1), roles: [] }] }).ok,
      ).toBe(false);
      expect(
        parseKeyRegistry({
          ...base,
          keys: [{ ...entryOf(k1), status: 'pending' }],
        }).ok,
      ).toBe(false);
      expect(
        parseKeyRegistry({
          ...base,
          keys: [{ ...entryOf(k1), not_after: '2025-01-01T00:00:00.000Z' }],
        }).ok,
      ).toBe(false);
    });

    it('rejects a non-object registry', () => {
      expect(parseKeyRegistry('registry').ok).toBe(false);
    });
  });
});
