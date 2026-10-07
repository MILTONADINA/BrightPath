import { Module, Global } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { SupabaseStrategy } from './supabase.strategy';
import { createClient } from '@supabase/supabase-js';
import { RolesController } from './roles.controller';
import { RolesPermissionsController } from './roles-permissions.controller';
import { RolesContextsController } from './roles-contexts.controller';
import { AuthController } from './auth.controller';
import { AuthSessionController } from './auth-session.controller';
import { AuthDevController } from './auth-dev.controller';
import { AuthIdentityController } from './auth-identity.controller';
import { AuthUsernameController } from './auth-username.controller';
import { AuthImpersonationController } from './auth-impersonation.controller';
import { AuthVerificationController } from './auth-verification.controller';
import { AuthVerificationService } from './auth-verification.service';
import { EmailModule } from '../communication/email/email.module';
import { ImpersonationService } from './impersonation.service';
import { ImpersonationAuditService } from './impersonation-audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { SecurityService } from '../security/security.service';
import { AuthHookController } from './auth-hook.controller';
import { SecuritySessionsService } from '../security/security-sessions.service';
import { SecurityMfaService } from '../security/security-mfa.service';
import { SecurityLockoutService } from '../security/security-lockout.service';
import { RecentReauthGuard } from './recent-reauth.guard';
import { PasskeyController } from './passkey.controller';
import { PasskeyService } from './passkey.service';
import { BffWebSessionController } from './bff-web-session.controller';
import { BffWebSessionService } from './bff-web-session.service';
import { BffWebSessionRuntime } from './bff-web-session.runtime';
import { BffCeremonyController } from './bff-ceremony.controller';
import { BffCeremonyRuntime } from './bff-ceremony.runtime';
import { BffCeremonyService } from './bff-ceremony.service';
import { AccountSetupService } from './account-setup.service';
import {
  PrismaCeremonyIdentityDirectory,
  SupabaseCeremonyIdentityAdmin,
} from './bff-ceremony-identity.helper';

@Global()
@Module({
  imports: [PassportModule, EmailModule],
  controllers: [
    // Attested login-attempt ingest — the only safe way to drive account
    // lockout, since the backend never observes a failed sign-in itself.
    AuthHookController,
    AuthSessionController,
    RolesController,
    RolesPermissionsController,
    RolesContextsController,
    AuthController,
    AuthDevController,
    AuthIdentityController,
    AuthUsernameController,
    AuthImpersonationController,
    AuthVerificationController,
    PasskeyController,
    // ADR-005 web session transitions; disabled without server configuration.
    BffWebSessionController,
    // INV-SEC-030 identity ceremonies; disabled without server configuration.
    BffCeremonyController,
  ],
  providers: [
    SupabaseStrategy,
    PrismaService,
    AuthVerificationService,
    ImpersonationService,
    ImpersonationAuditService,
    SecurityService,
    SecuritySessionsService,
    SecurityMfaService,
    SecurityLockoutService,
    RecentReauthGuard,
    PasskeyService,
    BffWebSessionService,
    BffCeremonyService,
    AccountSetupService,
    {
      // Server-owned bounded configuration only. Unset flag → disabled runtime;
      // an invalid enabled configuration refuses to start.
      provide: BffWebSessionRuntime,
      inject: [PrismaService, SupabaseStrategy],
      useFactory: (prisma: PrismaService, strategy: SupabaseStrategy) =>
        BffWebSessionRuntime.fromEnvironment(process.env, prisma, strategy),
    },
    {
      // INV-SEC-030: disabled unless BFF_CEREMONIES_ENABLED is exactly `true`;
      // an enabled configuration over a disabled session runtime refuses to start.
      provide: BffCeremonyRuntime,
      inject: [
        PrismaService,
        BffWebSessionRuntime,
        'SUPABASE_CLIENT',
        SecurityService,
        SupabaseStrategy,
      ],
      useFactory: (
        prisma: PrismaService,
        session: BffWebSessionRuntime,
        supabase: ReturnType<typeof createClient>,
        security: SecurityService,
        strategy: SupabaseStrategy,
      ) =>
        BffCeremonyRuntime.fromEnvironment(process.env, session, {
          directory: new PrismaCeremonyIdentityDirectory(prisma),
          admin: new SupabaseCeremonyIdentityAdmin(supabase),
          db: prisma,
          security,
          strategy,
        }),
    },
    {
      provide: 'SUPABASE_CLIENT',
      useFactory: () => {
        return createClient(
          process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '',
          process.env.SUPABASE_SERVICE_ROLE_KEY || '',
        );
      },
    },
  ],
  exports: [
    SupabaseStrategy,
    PassportModule,
    RecentReauthGuard,
    'SUPABASE_CLIENT',
    // AppModule's global BffGlobalIntakeGuard binds to the same runtime.
    BffWebSessionRuntime,
    // The invitation ceremony (OnboardingModule) shares the ceremony runtime.
    BffCeremonyRuntime,
    // Provisioning (staff, guardian import, reconciliation) delivers setup links.
    AccountSetupService,
  ],
})
export class AuthModule {}
