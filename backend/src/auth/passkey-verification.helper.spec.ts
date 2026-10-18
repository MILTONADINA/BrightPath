import { bytesBase64Url } from './passkey-crypto.helper';
import {
  verifyBoundPasskeyAuthentication,
  verifyBoundPasskeyRegistration,
} from './passkey-verification.helper';
import {
  RP,
  CHALLENGE,
  fixture,
  registrationInput,
  authenticationInput,
  clientData,
} from '../../test/support/passkey-authenticator-fixture';

describe('passkey cryptographic verification boundary', () => {
  it('accepts a bound none-attestation and rejects changed origin or credential ID', async () => {
    const value = await fixture();
    const input = registrationInput(
      value.credentialId,
      value.rpHash,
      value.publicKey,
    );
    await expect(
      verifyBoundPasskeyRegistration({
        input,
        expectedChallenge: CHALLENGE,
        rp: RP,
      }),
    ).resolves.toMatchObject({ userVerified: true });
    await expect(
      verifyBoundPasskeyRegistration({
        input: { ...input, credentialId: bytesBase64Url(new Uint8Array([1])) },
        expectedChallenge: CHALLENGE,
        rp: RP,
      }),
    ).resolves.toBeNull();
    await expect(
      verifyBoundPasskeyRegistration({
        input: {
          ...input,
          clientDataJSON: bytesBase64Url(
            clientData('webauthn.create', 'https://evil.example').slice(),
          ),
        },
        expectedChallenge: CHALLENGE,
        rp: RP,
      }),
    ).resolves.toBeNull();
  });

  it('accepts a genuine ES256 assertion and rejects wrong-key, origin, UV, and counter replay', async () => {
    const value = await fixture();
    const input = await authenticationInput({
      privateKey: value.pair.privateKey,
      credentialId: value.credentialId,
      rpHash: value.rpHash,
    });
    const credential = {
      id: input.credentialId,
      publicKey: value.publicKey,
      counter: 1,
    };
    await expect(
      verifyBoundPasskeyAuthentication({
        input,
        expectedChallenge: CHALLENGE,
        rp: RP,
        credential,
      }),
    ).resolves.toMatchObject({ newCounter: 2, userVerified: true });

    const attacker = await fixture();
    const adversarialInputs = [
      await authenticationInput({
        privateKey: attacker.pair.privateKey,
        credentialId: value.credentialId,
        rpHash: value.rpHash,
      }),
      await authenticationInput({
        privateKey: value.pair.privateKey,
        credentialId: value.credentialId,
        rpHash: value.rpHash,
        origin: 'https://evil.example',
      }),
      await authenticationInput({
        privateKey: value.pair.privateKey,
        credentialId: value.credentialId,
        rpHash: value.rpHash,
        flags: 0x01,
      }),
      await authenticationInput({
        privateKey: value.pair.privateKey,
        credentialId: value.credentialId,
        rpHash: value.rpHash,
        counter: 1,
      }),
    ];
    for (const adversarial of adversarialInputs) {
      await expect(
        verifyBoundPasskeyAuthentication({
          input: adversarial,
          expectedChallenge: CHALLENGE,
          rp: RP,
          credential,
        }),
      ).resolves.toBeNull();
    }
  });

  it('turns deterministic malformed DER encodings into ordinary failures', async () => {
    const value = await fixture();
    const valid = await authenticationInput({
      privateKey: value.pair.privateKey,
      credentialId: value.credentialId,
      rpHash: value.rpHash,
    });
    const malformed = [
      [],
      [0x30],
      [0x30, 0x06, 0x02, 0x01, 0x01],
      [0x30, 0x07, 0x02, 0x01, 0x01, 0x02, 0x01, 0x01, 0x00],
      [0x30, 0x06, 0x02, 0x01, 0x80, 0x02, 0x01, 0x01],
      [0x30, 0x07, 0x02, 0x02, 0x00, 0x01, 0x02, 0x01, 0x01],
      Array(64).fill(0),
    ];
    for (const bytes of malformed) {
      await expect(
        verifyBoundPasskeyAuthentication({
          input: {
            ...valid,
            signature: bytesBase64Url(new Uint8Array(bytes)),
          },
          expectedChallenge: CHALLENGE,
          rp: RP,
          credential: {
            id: valid.credentialId,
            publicKey: value.publicKey,
            counter: 1,
          },
        }),
      ).resolves.toBeNull();
    }
  });
});
