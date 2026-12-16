/**
 * INV-AUTHZ-110 (ADR-007 Amendment 4): production refuses unless the owner's
 * signed acceptance receipt verifies. The owner signed it on 2026-12-11
 * (commit c543aecf4e), so the committed receipt verifies; absent, malformed,
 * wrong-digest and wrong-signer receipts (each in a temporary directory) still
 * leave a verified production boot refusing RELEASE_CONTROL_AMENDMENT_NOT_ACCEPTED.
 *
 * The parser is proved on a REAL owner signature without anyone signing: the
 * owner's TRUST-R4 receipt commit (namespace `git`). The only signer this spec
 * creates is a disposable `practice-` key held in memory; it is never the
 * owner and every runtime path refuses it.
 *
 * INV-VERIFY-097: the committed amendment digest pin reads docs/ outside the
 * canonical backend-only mount, so it runs on the host in the sibling
 * release-control-acceptance.helper.repo-contract.test.ts with the same
 * describe title and assertions.
 */
import { mkdtempSync } from '../../test/temp-root';
import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  AMENDMENT_4_SHA256,
  AMENDMENT_RECEIPT_NAMESPACE,
  AMENDMENT_RECEIPT_PATH,
  AMENDMENT_SIGNATURE_PATH,
  OWNER_RECEIPT_FINGERPRINT,
  amendmentReceiptBytes,
  amendmentReceiptVerifies,
  releaseControlAmendmentAccepted,
  sshFingerprint,
  verifySshSignature,
} from './release-control-acceptance.helper';
import { releaseControlRuntimeRefusal } from './release-control-runtime-admission.helper';
import { sha256Digest } from './release-authority-canonical.helper';
import type { ReleaseAuthorityBootSource } from './release-authority-gate.helper';
import {
  TEST_CATALOGUE_DIGEST,
  TEST_CATALOGUE_IDS,
  TEST_TARGET,
  testObservation,
  testPolicy,
  testSigner,
} from './testing/release-authority.fixtures';
import {
  TRUST_R4_PAYLOAD_B64,
  TRUST_R4_SIGNATURE,
} from './testing/owner-receipt-signature.vector';

const R4_PAYLOAD = Buffer.from(TRUST_R4_PAYLOAD_B64, 'base64');

const str = (value: Buffer): Buffer => {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(value.length, 0);
  return Buffer.concat([length, value]);
};

/** A disposable practice signer producing the exact `ssh-keygen -Y sign` format. */
function practiceSigner() {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  const jwk = publicKey.export({ format: 'jwk' });
  const raw = Buffer.from(String(jwk.x), 'base64url');
  const blob = Buffer.concat([str(Buffer.from('ssh-ed25519')), str(raw)]);
  const armor = (message: Buffer, namespace: string, hash = 'sha512') => {
    const signed = Buffer.concat([
      Buffer.from('SSHSIG'),
      str(Buffer.from(namespace)),
      str(Buffer.alloc(0)),
      str(Buffer.from(hash)),
      str(createHash('sha512').update(message).digest()),
    ]);
    const signature = sign(null, signed, privateKey);
    const version = Buffer.alloc(4);
    version.writeUInt32BE(1, 0);
    const body = Buffer.concat([
      Buffer.from('SSHSIG'),
      version,
      str(blob),
      str(Buffer.from(namespace)),
      str(Buffer.alloc(0)),
      str(Buffer.from(hash)),
      str(Buffer.concat([str(Buffer.from('ssh-ed25519')), str(signature)])),
    ]).toString('base64');
    const lines = body.match(/.{1,70}/g) ?? [];
    return `-----BEGIN SSH SIGNATURE-----\n${lines.join('\n')}\n-----END SSH SIGNATURE-----\n`;
  };
  return { fingerprint: sshFingerprint(blob), armor };
}

function receiptDir(receipt: Buffer | null, signature: string | null) {
  const dir = mkdtempSync(join(tmpdir(), 'bp-amendment-receipt-'));
  const files = { receipt: join(dir, 'r'), signature: join(dir, 'r.sig') };
  if (receipt) writeFileSync(files.receipt, receipt);
  if (signature !== null) writeFileSync(files.signature, signature);
  return files;
}

function productionBoot(): ReleaseAuthorityBootSource {
  const bytes = JSON.stringify(
    testPolicy([
      { signer: testSigner('owner-key'), roles: ['OWNER_APPROVER'] },
      { signer: testSigner('artifact-key'), roles: ['ARTIFACT_SIGNER'] },
      { signer: testSigner('profile-key'), roles: ['PROFILE_SIGNER'] },
    ]),
  );
  return {
    policy_bytes: bytes,
    anchor_digest: sha256Digest(bytes),
    observation: testObservation({ target: TEST_TARGET }),
    catalogue: { digest: TEST_CATALOGUE_DIGEST, ids: TEST_CATALOGUE_IDS },
    target: TEST_TARGET,
    artifact_manifest_digest: sha256Digest('installed-artifact-manifest'),
  };
}

const refusalWith = (files: { receipt: string; signature: string }) =>
  releaseControlRuntimeRefusal(
    productionBoot(),
    {},
    releaseControlAmendmentAccepted(files),
  );

describe('verifySshSignature (owner receipt verification)', () => {
  it('verifies the real owner TRUST-R4 signature for the registered fingerprint', () => {
    expect(
      verifySshSignature(
        TRUST_R4_SIGNATURE,
        R4_PAYLOAD,
        'git',
        OWNER_RECEIPT_FINGERPRINT,
      ),
    ).toBe(true);
  });

  it('refuses one changed payload byte, another namespace or another fingerprint', () => {
    const tampered = Buffer.from(R4_PAYLOAD);
    tampered[10] ^= 1;
    expect(
      verifySshSignature(
        TRUST_R4_SIGNATURE,
        tampered,
        'git',
        OWNER_RECEIPT_FINGERPRINT,
      ),
    ).toBe(false);
    expect(
      verifySshSignature(
        TRUST_R4_SIGNATURE,
        R4_PAYLOAD,
        AMENDMENT_RECEIPT_NAMESPACE,
        OWNER_RECEIPT_FINGERPRINT,
      ),
    ).toBe(false);
    const practice = practiceSigner();
    expect(
      verifySshSignature(
        TRUST_R4_SIGNATURE,
        R4_PAYLOAD,
        'git',
        practice.fingerprint,
      ),
    ).toBe(false);
  });

  it('accepts a well-formed practice signature only for that practice fingerprint', () => {
    const practice = practiceSigner();
    const message = amendmentReceiptBytes();
    const armored = practice.armor(message, AMENDMENT_RECEIPT_NAMESPACE);
    expect(
      verifySshSignature(
        armored,
        message,
        AMENDMENT_RECEIPT_NAMESPACE,
        practice.fingerprint,
      ),
    ).toBe(true);
    expect(
      verifySshSignature(
        armored,
        message,
        AMENDMENT_RECEIPT_NAMESPACE,
        OWNER_RECEIPT_FINGERPRINT,
      ),
    ).toBe(false);
  });

  it('refuses malformed armour, a sha256 signature and trailing bytes', () => {
    const practice = practiceSigner();
    const message = amendmentReceiptBytes();
    const ns = AMENDMENT_RECEIPT_NAMESPACE;
    for (const bad of [
      '',
      'not a signature',
      TRUST_R4_SIGNATURE.replace('BEGIN SSH SIGNATURE', 'BEGIN PGP SIGNATURE'),
      TRUST_R4_SIGNATURE.replace('U1NIU0lH', 'U1NIU0lI'),
      practice.armor(message, ns, 'sha256'),
    ])
      expect(verifySshSignature(bad, message, ns, practice.fingerprint)).toBe(
        false,
      );
    const good = practice.armor(message, ns);
    const body = good.split('\n').slice(1, -2).join('');
    const trailing = Buffer.concat([
      Buffer.from(body, 'base64'),
      Buffer.from([0]),
    ]).toString('base64');
    expect(
      verifySshSignature(
        `-----BEGIN SSH SIGNATURE-----\n${trailing}\n-----END SSH SIGNATURE-----\n`,
        message,
        ns,
        practice.fingerprint,
      ),
    ).toBe(false);
  });
});

describe('releaseControlAmendmentAccepted (INV-AUTHZ-110)', () => {
  it("the owner's signed receipt in this tree verifies, so a verified production boot is admitted on this ground", () => {
    expect(releaseControlAmendmentAccepted()).toBe(true);
    expect(
      amendmentReceiptVerifies(
        {
          receipt: AMENDMENT_RECEIPT_PATH,
          signature: AMENDMENT_SIGNATURE_PATH,
        },
        OWNER_RECEIPT_FINGERPRINT,
      ),
    ).toBe(true);
    expect(releaseControlRuntimeRefusal(productionBoot(), {})).toBeNull();
  });

  it("the committed receipt's exact bytes and signature are what admit it: a one-byte change or another signer refuses", () => {
    const receipt = readFileSync(AMENDMENT_RECEIPT_PATH);
    const signature = readFileSync(AMENDMENT_SIGNATURE_PATH, 'utf8');
    const changed = Buffer.from(receipt);
    changed[changed.length - 2] ^= 0x01;
    expect(
      releaseControlAmendmentAccepted(receiptDir(changed, signature)),
    ).toBe(false);
    expect(
      amendmentReceiptVerifies(
        receiptDir(receipt, signature),
        practiceSigner().fingerprint,
      ),
    ).toBe(false);
    expect(
      releaseControlAmendmentAccepted(receiptDir(receipt, signature)),
    ).toBe(true);
  });

  it('absent receipt or absent signature: production refuses', () => {
    const practice = practiceSigner();
    const sig = practice.armor(
      amendmentReceiptBytes(),
      AMENDMENT_RECEIPT_NAMESPACE,
    );
    for (const files of [
      receiptDir(null, null),
      receiptDir(amendmentReceiptBytes(), null),
      receiptDir(null, sig),
    ])
      expect(refusalWith(files)).toBe('RELEASE_CONTROL_AMENDMENT_NOT_ACCEPTED');
  });

  it('malformed signature: production refuses', () => {
    for (const sig of ['', 'garbage', TRUST_R4_SIGNATURE.slice(0, 80)])
      expect(refusalWith(receiptDir(amendmentReceiptBytes(), sig))).toBe(
        'RELEASE_CONTROL_AMENDMENT_NOT_ACCEPTED',
      );
  });

  it('wrong digest: a receipt naming other amendment bytes refuses, even with the owner signature format', () => {
    const wrong = Buffer.from(
      amendmentReceiptBytes()
        .toString()
        .replace(AMENDMENT_4_SHA256, 'e'.repeat(64)),
    );
    const extra = Buffer.concat([amendmentReceiptBytes(), Buffer.from('\n')]);
    for (const receipt of [wrong, extra])
      expect(refusalWith(receiptDir(receipt, TRUST_R4_SIGNATURE))).toBe(
        'RELEASE_CONTROL_AMENDMENT_NOT_ACCEPTED',
      );
  });

  it('wrong signer: a valid practice signature over the exact receipt bytes refuses', () => {
    const practice = practiceSigner();
    const sig = practice.armor(
      amendmentReceiptBytes(),
      AMENDMENT_RECEIPT_NAMESPACE,
    );
    expect(
      verifySshSignature(
        sig,
        amendmentReceiptBytes(),
        AMENDMENT_RECEIPT_NAMESPACE,
        practice.fingerprint,
      ),
    ).toBe(true);
    expect(refusalWith(receiptDir(amendmentReceiptBytes(), sig))).toBe(
      'RELEASE_CONTROL_AMENDMENT_NOT_ACCEPTED',
    );
  });

  it('the byte and signature checks bite for a named practice signer (spec-only seam)', () => {
    const practice = practiceSigner();
    const ns = AMENDMENT_RECEIPT_NAMESPACE;
    const good = amendmentReceiptBytes();
    expect(
      amendmentReceiptVerifies(
        receiptDir(good, practice.armor(good, ns)),
        practice.fingerprint,
      ),
    ).toBe(true);
    const wrong = Buffer.from(
      good.toString().replace(AMENDMENT_4_SHA256, 'e'.repeat(64)),
    );
    expect(
      amendmentReceiptVerifies(
        receiptDir(wrong, practice.armor(wrong, ns)),
        practice.fingerprint,
      ),
    ).toBe(false);
    expect(
      amendmentReceiptVerifies(
        receiptDir(good, practice.armor(wrong, ns)),
        practice.fingerprint,
      ),
    ).toBe(false);
    expect(
      amendmentReceiptVerifies(
        receiptDir(good, practice.armor(good, 'git')),
        practice.fingerprint,
      ),
    ).toBe(false);
  });

  it('wrong namespace: the owner TRUST-R4 git signature is not an acceptance', () => {
    expect(refusalWith(receiptDir(R4_PAYLOAD, TRUST_R4_SIGNATURE))).toBe(
      'RELEASE_CONTROL_AMENDMENT_NOT_ACCEPTED',
    );
  });
});
