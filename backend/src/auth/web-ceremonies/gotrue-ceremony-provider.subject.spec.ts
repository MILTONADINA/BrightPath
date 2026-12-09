import type { DomainException } from '../../common/errors/domain.exception';
import { providerRequestPrincipal } from '../provider-principal-request.helper';
import { ErrorCode } from '../../common/errors/error-codes';
import type { CeremonyLinkMailPort } from './ceremony-link-mailer.helper';
import type { MfaTokenValidator } from './gotrue-mfa-provider.helper';
import { BffMfaCustody } from './bff-mfa-custody.helper';
import {
  GoTrueCeremonyProvider,
  type CeremonyProviderConfig,
} from './gotrue-ceremony-provider.helper';

const ORIGIN = 'https://auth.example.test';
const EMAIL = 'invitee@example.test';
const PASSWORD = 'Str0ng!Passw0rd';
const SUBJECT = '5e1f000d-0000-4000-8000-000000000009';
const SERVICE_ROLE = 'service-role-key';

function reply(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function provider(transport: jest.Mock): GoTrueCeremonyProvider {
  const custody = Object.assign(Object.create(BffMfaCustody.prototype), {
    capture: jest.fn(),
  });
  const validator: MfaTokenValidator = {
    validateProviderAccessToken: jest.fn(),
  };
  const mail: CeremonyLinkMailPort = { sendLink: jest.fn() };
  const config: CeremonyProviderConfig = {
    serviceRoleKey: SERVICE_ROLE,
    mail,
  };
  return new GoTrueCeremonyProvider(
    ORIGIN,
    'anon-key',
    custody,
    validator,
    config,
    transport,
  );
}

async function codeOf(work: Promise<unknown>): Promise<string> {
  try {
    await work;
  } catch (error) {
    return (error as DomainException).code;
  }
  throw new Error('expected the call to reject');
}

describe('GoTrueCeremonyProvider.createEmailPasswordSubject', () => {
  it('creates the subject through the admin API with a confirmed address and returns its id', async () => {
    const transport = jest.fn().mockResolvedValue(reply({ id: SUBJECT }));

    await expect(
      provider(transport).createEmailPasswordSubject({
        email: EMAIL,
        password: PASSWORD,
      }),
    ).resolves.toEqual({ subjectId: SUBJECT });

    expect(transport).toHaveBeenCalledTimes(1);
    const [url, init] = transport.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${ORIGIN}/auth/v1/admin/users`);
    expect(providerRequestPrincipal(init)).toEqual({ identifier: EMAIL });
    expect(init.method).toBe('POST');
    expect(init.headers).toMatchObject({
      Authorization: `Bearer ${SERVICE_ROLE}`,
    });
    expect(JSON.parse(String(init.body))).toEqual({
      email: EMAIL,
      password: PASSWORD,
      email_confirm: true,
    });
  });

  it('refuses a malformed address before any provider call', async () => {
    const transport = jest.fn();

    await expect(
      codeOf(
        provider(transport).createEmailPasswordSubject({
          email: 'not-an-address',
          password: PASSWORD,
        }),
      ),
    ).resolves.toBe(ErrorCode.AUTH_CEREMONY_UNAVAILABLE);
    expect(transport).not.toHaveBeenCalled();
  });

  it('refuses a password beyond the bounded length before any provider call', async () => {
    const transport = jest.fn();

    await expect(
      codeOf(
        provider(transport).createEmailPasswordSubject({
          email: EMAIL,
          password: 'x'.repeat(1025),
        }),
      ),
    ).resolves.toBe(ErrorCode.AUTH_CEREMONY_UNAVAILABLE);
    expect(transport).not.toHaveBeenCalled();
  });

  it('refuses a provider answer whose subject id is not a UUID', async () => {
    const transport = jest
      .fn()
      .mockResolvedValue(reply({ id: 'subject-not-a-uuid' }));

    await expect(
      codeOf(
        provider(transport).createEmailPasswordSubject({
          email: EMAIL,
          password: PASSWORD,
        }),
      ),
    ).resolves.toBe(ErrorCode.AUTH_CEREMONY_UNAVAILABLE);
  });
});
