import { SignupCrypto } from './signup-crypto.helper';
import { SelfSignupService } from './signup.service';
import type { SignupRegistration, SignupSubject } from './signup.contract';

export const address = '192.0.2.1';
export const email = 'founder@example.test';
export const registrationId = '10000000-0000-4000-8000-000000000001';
export const subjectId = '10000000-0000-4000-8000-000000000002';
export const challengeId = '10000000-0000-4000-8000-000000000003';
export const otherId = '10000000-0000-4000-8000-000000000004';
export const testPassword = () => ['Test', 'only', '0001', '!'].join('-');
export const input = () => ({
  email,
  password: testPassword(),
  method: 'email_password',
});
export const registration = (
  overrides: Partial<SignupRegistration> = {},
): SignupRegistration => ({
  id: registrationId,
  subject_id: subjectId,
  email,
  state: 'pending',
  policy_version: 'practice-v1',
  creation_digest: null,
  expires_at: new Date(Date.now() + 86_400_000),
  challenge_id: challengeId,
  code_digest: null,
  code_expires_at: new Date(Date.now() + 600_000),
  issued_at: new Date(),
  attempts: 0,
  verified_at: null,
  ...overrides,
});

export function signupFixture() {
  const row = registration();
  const store = {
    charge: jest.fn().mockResolvedValue(true),
    reserve: jest.fn().mockResolvedValue(row),
    readEmail: jest.fn().mockResolvedValue(row),
    read: jest.fn().mockResolvedValue(registration({ state: 'confirming' })),
    readChallenge: jest.fn().mockResolvedValue(row),
    issue: jest.fn().mockResolvedValue(row),
    claim: jest.fn().mockResolvedValue(registration({ state: 'confirming' })),
    complete: jest.fn().mockResolvedValue(true),
  };
  const subject: SignupSubject = { id: subjectId, email, confirmed: false };
  const provider = {
    create: jest.fn().mockResolvedValue(undefined),
    read: jest.fn().mockResolvedValue(subject),
    confirm: jest.fn().mockResolvedValue(undefined),
  };
  const mail = { send: jest.fn().mockResolvedValue(undefined) };
  const crypto = new SignupCrypto(Buffer.alloc(32, 7));
  const environment = jest.fn((): Record<string, string | undefined> => ({
    NODE_ENV: 'test',
  }));
  const deps = { store, provider, mail, crypto, environment, floorMs: 0 };
  return {
    row,
    subject,
    store,
    provider,
    mail,
    crypto,
    environment,
    deps,
    service: new SelfSignupService(deps),
  };
}
