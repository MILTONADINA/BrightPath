import { Module, Global } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { SupabaseStrategy } from './supabase.strategy';
import { createClient } from '@supabase/supabase-js';
import { RolesController } from './roles.controller';
import { RolesPermissionsController } from './roles-permissions.controller';
import { RolesContextsController } from './roles-contexts.controller';
import { AuthController } from './auth.controller';
import { AuthDevController } from './auth-dev.controller';
import { AuthIdentityController } from './auth-identity.controller';
import { AuthUsernameController } from './auth-username.controller';
import { AuthImpersonationController } from './auth-impersonation.controller';
import { PrismaService } from '../prisma/prisma.service';
import { SecurityService } from '../security/security.service';

@Global()
@Module({
  imports: [PassportModule],
  controllers: [RolesController, RolesPermissionsController, RolesContextsController, AuthController, AuthDevController, AuthIdentityController, AuthUsernameController, AuthImpersonationController],
  providers: [
    SupabaseStrategy,
    PrismaService,
    SecurityService,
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
  exports: [SupabaseStrategy, PassportModule, 'SUPABASE_CLIENT'],
})
export class AuthModule {}
