import { Module, Global } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { SupabaseStrategy } from './supabase.strategy';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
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
import { AuditService } from '../audit/audit.service';
import { SecurityService } from '../security/security.service';
import { AuthHookController } from './auth-hook.controller';
import { SecuritySessionsService } from '../security/security-sessions.service';
import { SecurityMfaService } from '../security/security-mfa.service';
import { SecurityLockoutService } from '../security/security-lockout.service';
import { RecentReauthGuard } from './recent-reauth.guard';
import { PasskeyController } from './passkey.controller';
import { PasskeyService } from './passkey.service';
import { BffWebSessionController } from './bff-web-session.controller';
import { AuthRecoveryController } from './auth-recovery.controller';
import { AuthSetupController } from './auth-setup.controller';
import { AuthMfaController } from './auth-mfa.controller';
import { AuthElevationController } from './auth-elevation.controller';
import {
  BFF_WEB_SESSION_RUNTIME,
  createBffWebSessionRuntime,
} from './bff-web-session.runtime';
import { createBffCeremonyDeps } from './bff-ceremony-deps.helper';
import { bffWebSessionRegistered, loadBffConfig } from './bff-config.helper';

// INV-SEC-035: the BFF route exists only while BFF_WEB_SESSION_ENABLED=true.
// Decided here, at module construction, so a disabled switch leaves no route.
// The offline OpenAPI export (SWAGGER_EXPORT=true, non-serving entry only)
// also registers the controller so backend/openapi.json documents it. That
// process has no BFF runtime (null provider below), no BFF guard and no
// listener, so every route still answers 404 there.
const bffWebSessionRoutes =
  bffWebSessionRegistered(process.env) || process.env.SWAGGER_EXPORT === 'true'
    ? [
        BffWebSessionController,
        AuthRecoveryController,
        AuthSetupController,
        AuthMfaController,
        AuthElevationController,
      ]
    : [];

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
    ...bffWebSessionRoutes,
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
    AuditService,
    {
      // ADR-005 runtime. Null unless BFF_WEB_SESSION_ENABLED=true (INV-SEC-035).
      provide: BFF_WEB_SESSION_RUNTIME,
      inject: [
        PrismaService,
        SupabaseStrategy,
        'SUPABASE_CLIENT',
        AuditService,
      ],
      useFactory: (
        prisma: PrismaService,
        strategy: SupabaseStrategy,
        client: SupabaseClient,
        audit: AuditService,
      ) =>
        createBffWebSessionRuntime(
          loadBffConfig(process.env),
          process.env,
          prisma,
          strategy,
          createBffCeremonyDeps(prisma, client),
          audit,
        ),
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
    BFF_WEB_SESSION_RUNTIME,
  ],
})
export class AuthModule {}
