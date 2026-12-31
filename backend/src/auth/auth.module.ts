import { ModuleRef } from '@nestjs/core';
import { admittedBeyondBaseline } from '../release-authority/signed-profile-opens.helper';
import { Module, Global } from '@nestjs/common';
import { NativeSessionController } from './native-session.controller';
import { NativeSessionService } from './native-session.service';
import { NativeOnlineProviderRevoker } from './native-provider-revocation-helper';
import { providerInternalTransport } from './provider-internal-transport.helper';
import { nativeCaptureLeaseMs } from './native-capture-lease.profile';
import { NativeSessionChannelGuard } from './native-session-channel-guard';
import { PassportModule } from '@nestjs/passport';
import { SupabaseStrategy } from './supabase.strategy';
import { createClient } from '@supabase/supabase-js';
import { resolveSupabaseInternalUrl } from '../config/supabase-internal-url.config';
import { RolesController } from './roles.controller';
import { RolesPermissionsController } from './roles-permissions.controller';
import { RolesContextsController } from './roles-contexts.controller';
import { AuthController } from './auth.controller';
import { AuthSessionController } from './auth-session.controller';
import { AuthDevController } from './auth-dev.controller';
import { authDevRoleRouteRegistered } from './auth-dev-config.helper';
import { AuthIdentityController } from './auth-identity.controller';
import { AuthUsernameController } from './auth-username.controller';
import { AuthVerificationController } from './auth-verification.controller';
import { AuthVerificationService } from './auth-verification.service';
import { AuthFactorAdmissionService } from './auth-factor-admission.service';
import { EmailModule } from '../communication/email/email.module';
import { EmailService } from '../communication/email/email.service';
import { EmailCeremonyLinkMailer } from './web-ceremonies/ceremony-link-mailer.helper';
import { SystemEmailLinkCustody } from '../communication/email/system-email/system-email-link-custody.helper';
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
import {
  BFF_WEB_SESSION_RUNTIME,
  createBffWebSessionRuntime,
} from './bff-web-session.runtime';
import { bffWebSessionRegistered, loadBffConfig } from './bff-config.helper';
import type { BffWebSessionRuntime } from './bff-web-session.runtime';
import { webCeremoniesRegistered } from './web-ceremonies/ceremony-config.helper';
import {
  WEB_CEREMONIES_RUNTIME,
  createWebCeremoniesRuntime,
} from './web-ceremonies/web-ceremonies.runtime';
import { RecoveryCeremonyController } from './web-ceremonies/recovery-ceremony.controller';
import { BffMfaChallengeController } from './web-ceremonies/bff-mfa-challenge.controller';
import { WebSessionMfaCeremonyController } from './web-ceremonies/mfa-ceremony.controller';
import { ElevationCeremonyController } from './web-ceremonies/elevation-ceremony.controller';
import { ProviderCeremonyController } from './web-ceremonies/provider-ceremony.controller';
import { WebNativeCredentialsController } from './web-native-credentials.controller';
import {
  WEB_NATIVE_CREDENTIALS_RUNTIME,
  createWebNativeCredentialsRuntime,
} from './web-native-credentials.helper';
import { RELEASE_ADMISSION_SET } from '../release-authority/release-admission-set.provider';
import type { ReleaseAdmissionSet } from '../release-authority/staging-boot-policy.loader';

// INV-SEC-035: the BFF route exists only while BFF_WEB_SESSION_ENABLED=true.
// Decided here, at module construction, so a disabled switch leaves no route.
// The offline OpenAPI export (SWAGGER_EXPORT=true, non-serving entry only)
// also registers the controller so backend/openapi.json documents it. That
// process has no BFF runtime (null provider below), no BFF guard and no
// listener, so every route still answers 404 there.
const bffWebSessionRoutes =
  bffWebSessionRegistered(process.env) || process.env.SWAGGER_EXPORT === 'true'
    ? [BffWebSessionController]
    : [];

// Feature 42: ceremony routes exist only while BFF_WEB_SESSION_ENABLED=true AND
// BFF_CEREMONIES_ENABLED=true (unset = no route = 404, no cookie). The offline
// OpenAPI export registers them for documentation only (runtime stays null,
// every route answers 404 there).
const webCeremonyRoutes =
  webCeremoniesRegistered(process.env) || process.env.SWAGGER_EXPORT === 'true'
    ? [
        RecoveryCeremonyController,
        WebSessionMfaCeremonyController,
        BffMfaChallengeController,
        ElevationCeremonyController,
        ProviderCeremonyController,
      ]
    : [];

// Feature 42 session list/revoke routes: same switch as the BFF routes.
// Revoke-all is enabled with BFF_WEB_SESSION_ENABLED; list and revoke-one also
// answer RELEASE.OPERATION.DISABLED (404) unless BFF_SESSION_LIST_ENABLED=true.
const webNativeCredentialRoutes =
  bffWebSessionRegistered(process.env) || process.env.SWAGGER_EXPORT === 'true'
    ? [WebNativeCredentialsController]
    : [];

// INV-SEC-102: the dev self-assign-role route exists only with an explicit
// AUTH_DEV_ROLE_ROUTE_ENABLED=true in a non-release-restricted development/test
// runtime. Decided here, at module construction; otherwise the route is a 404.
// The offline OpenAPI export (non-serving entry, no listener) registers it for
// documentation only, as for the BFF routes above.
const authDevRoutes =
  authDevRoleRouteRegistered(process.env) ||
  process.env.SWAGGER_EXPORT === 'true'
    ? [AuthDevController]
    : [];

@Global()
@Module({
  imports: [PassportModule, EmailModule],
  controllers: [
    NativeSessionController,
    // Attested login-attempt ingest — the only safe way to drive account
    // lockout, since the backend never observes a failed sign-in itself.
    AuthHookController,
    AuthSessionController,
    RolesController,
    RolesPermissionsController,
    RolesContextsController,
    AuthController,
    ...authDevRoutes,
    AuthIdentityController,
    AuthUsernameController,
    // O-05-2 (feature 05): /auth/impersonation/* is absent from the release-1
    // build, not merely denied; AuthImpersonationController is not registered.
    AuthVerificationController,
    PasskeyController,
    ...bffWebSessionRoutes,
    ...webCeremonyRoutes,
    ...webNativeCredentialRoutes,
  ],
  providers: [
    NativeSessionChannelGuard,
    {
      provide: NativeSessionService,
      inject: [PrismaService],
      useFactory: (prisma: PrismaService) =>
        new NativeSessionService(
          prisma,
          new NativeOnlineProviderRevoker(
            process.env.SUPABASE_URL || '',
            process.env.SUPABASE_ANON_KEY || '',
            providerInternalTransport(process.env),
          ),
          undefined,
          nativeCaptureLeaseMs(),
        ),
    },
    SupabaseStrategy,
    PrismaService,
    AuthVerificationService,
    // FR-015: exact provider-factor admission at each factor's provider effect.
    AuthFactorAdmissionService,
    ImpersonationService,
    ImpersonationAuditService,
    SecurityService,
    SecuritySessionsService,
    SecurityMfaService,
    SecurityLockoutService,
    RecentReauthGuard,
    PasskeyService,
    {
      // ADR-005 runtime. Null unless BFF_WEB_SESSION_ENABLED=true (INV-SEC-035).
      provide: BFF_WEB_SESSION_RUNTIME,
      inject: [PrismaService, SupabaseStrategy],
      useFactory: (prisma: PrismaService, strategy: SupabaseStrategy) =>
        createBffWebSessionRuntime(
          loadBffConfig(process.env),
          process.env,
          prisma,
          strategy,
        ),
    },
    {
      // Feature 42 ceremonies. Null unless both switches are true.
      // EmailService is the one transactional-email operation (LB-17): the
      // emailed recovery/setup link is delivered through it, never Supabase mail.
      provide: WEB_CEREMONIES_RUNTIME,
      inject: [
        BFF_WEB_SESSION_RUNTIME,
        PrismaService,
        SupabaseStrategy,
        EmailService,
        SystemEmailLinkCustody,
        ModuleRef,
        { token: RELEASE_ADMISSION_SET, optional: true },
      ],
      useFactory: (
        bff: BffWebSessionRuntime | null,
        prisma: PrismaService,
        strategy: SupabaseStrategy,
        email: EmailService,
        custody: SystemEmailLinkCustody,
        moduleRef: ModuleRef,
        release?: ReleaseAdmissionSet,
      ) =>
        createWebCeremoniesRuntime(
          process.env,
          bff,
          prisma,
          undefined,
          strategy,
          new EmailCeremonyLinkMailer(email, custody),
          (operationId) => admittedBeyondBaseline(moduleRef, operationId),
          release,
        ),
    },
    {
      // Feature 42 session list/revoke API. Null unless BFF_WEB_SESSION_ENABLED=true.
      provide: WEB_NATIVE_CREDENTIALS_RUNTIME,
      inject: [BFF_WEB_SESSION_RUNTIME, PrismaService],
      useFactory: (bff: BffWebSessionRuntime | null, prisma: PrismaService) =>
        createWebNativeCredentialsRuntime(process.env, bff, prisma),
    },
    {
      provide: 'SUPABASE_CLIENT',
      useFactory: () => {
        return createClient(
          resolveSupabaseInternalUrl(process.env.SUPABASE_INTERNAL_URL) ??
            (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || ''),
          process.env.SUPABASE_SERVICE_ROLE_KEY || '',
        );
      },
    },
  ],
  exports: [
    SupabaseStrategy,
    PassportModule,
    RecentReauthGuard,
    AuthFactorAdmissionService,
    'SUPABASE_CLIENT',
    BFF_WEB_SESSION_RUNTIME,
    WEB_CEREMONIES_RUNTIME,
  ],
})
export class AuthModule {}
