import {
  createHmac,
  randomInt,
  randomUUID,
  timingSafeEqual,
} from 'node:crypto';
import { isIP } from 'node:net';
import { clientAddressKey } from '../../common/guards/client-address-key.helper';

/** Separate domains prevent a proof digest becoming an abuse identifier. */
export class SignupCrypto {
  constructor(private readonly material: Buffer) {
    if (material.length < 32) throw new Error('SELF_SIGNUP_KEY_UNAVAILABLE');
  }

  id(): string {
    return randomUUID();
  }

  code(): string {
    return randomInt(0, 1_000_000).toString().padStart(6, '0');
  }

  proof(challengeId: string, code: string): string {
    return this.digest('proof', `${challengeId}\0${code}`);
  }

  creation(subjectId: string, email: string, password: string): string {
    return this.digest(
      'creation',
      JSON.stringify([subjectId, email, password]),
    );
  }

  matchesCreation(
    digest: string | null,
    subjectId: string,
    email: string,
    password: string,
  ): boolean {
    return (
      digest !== null &&
      /^[a-f0-9]{64}$/.test(digest) &&
      timingSafeEqual(
        Buffer.from(digest),
        Buffer.from(this.creation(subjectId, email, password)),
      )
    );
  }

  budget(dimension: string, value: string): string {
    if (dimension === 'address') {
      if (!isIP(value)) throw new Error('SELF_SIGNUP_ADDRESS_UNAVAILABLE');
      // Use the existing anonymous tracker, including IPv6 /64 aggregation.
      value = clientAddressKey({ ip: value });
    }
    return this.digest(`budget:${dimension}`, value);
  }

  private digest(domain: string, value: string): string {
    return createHmac('sha256', this.material)
      .update(`${domain}\0${value}`)
      .digest('hex');
  }
}
