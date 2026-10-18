import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { IS_PUBLIC_KEY } from './public.decorator';
import { PasskeyController } from './passkey.controller';
import {
  PasskeyAuthenticationOptionsDto,
  VerifyPasskeyRegistrationDto,
} from './dto/passkey.dto';

describe('PasskeyController contract', () => {
  const passkeys = {
    registrationOptions: jest.fn(),
    verifyRegistration: jest.fn(),
    authenticationOptions: jest.fn(),
    verifyAuthentication: jest.fn(),
  };
  const controller = new PasskeyController(passkeys as never);
  const pipe = new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
  });

  afterEach(() => jest.clearAllMocks());

  it('derives registration authority only from the guarded request principal', () => {
    const request = {
      user: {
        sub: '10000000-0000-4000-8000-000000000001',
        tenant_id: '20000000-0000-4000-8000-000000000002',
        email: 'user@example.com',
      },
      ip: '203.0.113.30',
      socket: { remoteAddress: '10.0.0.1' },
    } as never;
    controller.registrationOptions(request, { name: 'Laptop' });
    expect(passkeys.registrationOptions).toHaveBeenCalledWith(
      {
        userId: '10000000-0000-4000-8000-000000000001',
        tenantId: '20000000-0000-4000-8000-000000000002',
        email: 'user@example.com',
      },
      { name: 'Laptop' },
      '203.0.113.30',
    );
  });

  it('marks only pre-authentication option and verification routes public', () => {
    expect(
      Reflect.getMetadata(
        IS_PUBLIC_KEY,
        PasskeyController.prototype.authenticationOptions,
      ),
    ).toBe(true);
    expect(
      Reflect.getMetadata(
        IS_PUBLIC_KEY,
        PasskeyController.prototype.verifyAuthentication,
      ),
    ).toBe(true);
    expect(
      Reflect.getMetadata(
        IS_PUBLIC_KEY,
        PasskeyController.prototype.registrationOptions,
      ),
    ).not.toBe(true);
    expect(
      Reflect.getMetadata(
        IS_PUBLIC_KEY,
        PasskeyController.prototype.verifyRegistration,
      ),
    ).not.toBe(true);
  });

  it('rejects overposted identity and malformed WebAuthn fields at the DTO boundary', async () => {
    const transform = (value: unknown) =>
      pipe.transform(value, {
        type: 'body',
        metatype: VerifyPasskeyRegistrationDto,
      });
    await expect(
      transform({
        ceremonyId: '30000000-0000-4000-8000-000000000003',
        credentialId: 'Y3JlZGVudGlhbA',
        clientDataJSON: 'Y2xpZW50',
        attestationObject: 'YXR0ZXN0YXRpb24',
        userId: 'attacker-selected-user',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      transform({
        ceremonyId: 'not-a-uuid',
        credentialId: '***',
        clientDataJSON: 'Y2xpZW50',
        attestationObject: 'YXR0ZXN0YXRpb24',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('validates pre-auth identifiers instead of coercing them', async () => {
    await expect(
      pipe.transform(
        { email: ['user@example.com'] },
        { type: 'body', metatype: PasskeyAuthenticationOptionsDto },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
