import { Inject, Injectable, Logger } from '@nestjs/common';
import type { SupabaseClient } from '@supabase/supabase-js';
import { PrismaService } from '../prisma/prisma.service';
import { RateLimitService } from '../cache/rate-limit.service';
import { EncryptionService } from '../common/encryption.service';
import type {
  PasskeyAuthenticationOptionsDto,
  PasskeyRegistrationOptionsDto,
  VerifyPasskeyAuthenticationDto,
  VerifyPasskeyRegistrationDto,
} from './dto/passkey.dto';
import { resolvePasskeyRelyingParty } from './passkey-config.helper';
import {
  beginPasskeyRegistration,
  finishPasskeyRegistration,
} from './passkey-registration.helper';
import {
  beginPasskeyAuthentication,
  finishPasskeyAuthentication,
} from './passkey-authentication.helper';

@Injectable()
export class PasskeyService {
  private readonly logger = new Logger(PasskeyService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly rateLimit: RateLimitService,
    private readonly encryption: EncryptionService,
    @Inject('SUPABASE_CLIENT') private readonly provider: SupabaseClient,
  ) {}

  registrationOptions(
    actor: { userId: string; tenantId: string | null; email?: string },
    input: PasskeyRegistrationOptionsDto,
    network: string,
  ) {
    return beginPasskeyRegistration({
      prisma: this.prisma,
      actor,
      input,
      network,
      rp: resolvePasskeyRelyingParty(),
    });
  }

  async verifyRegistration(
    actor: { userId: string; tenantId: string | null; email?: string },
    input: VerifyPasskeyRegistrationDto,
  ) {
    const result = await finishPasskeyRegistration({
      prisma: this.prisma,
      actor,
      input,
      rp: resolvePasskeyRelyingParty(),
    });
    this.logger.log(
      JSON.stringify({
        event: 'passkey.registration.completed',
        userId: actor.userId,
        tenantId: actor.tenantId,
        recovered: result.recovered === true,
      }),
    );
    return result;
  }

  authenticationOptions(
    input: PasskeyAuthenticationOptionsDto,
    network: string,
  ) {
    return beginPasskeyAuthentication(
      {
        prisma: this.prisma,
        rateLimit: this.rateLimit,
        encryption: this.encryption,
        provider: this.provider,
        rp: resolvePasskeyRelyingParty(),
      },
      input,
      network,
    );
  }

  async verifyAuthentication(input: VerifyPasskeyAuthenticationDto) {
    const result = await finishPasskeyAuthentication(
      {
        prisma: this.prisma,
        rateLimit: this.rateLimit,
        encryption: this.encryption,
        provider: this.provider,
        rp: resolvePasskeyRelyingParty(),
      },
      input,
    );
    this.logger.log(
      JSON.stringify({ event: 'passkey.authentication.completed' }),
    );
    return result;
  }
}
