import {
  CanActivate,
  ExecutionContext,
  INestApplication,
  Provider,
  Type,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PlatformOperatorGrantGuard } from '../platform/platform-operator-grant.guard';
import { PrismaService } from '../prisma/prisma.service';
import { LocalePolicyAdmissionGuard } from './locale-policy-admission.guard';
import { LocalePolicyCapabilityGuard } from './locale-policy-capability.guard';

export interface TestPrincipal {
  sub: string;
  tenant_id?: string;
  schools?: string[];
}

/** Authentication and capability stand-ins: the principal is whatever the test set. */
const principalGuard = (current: () => TestPrincipal): CanActivate => ({
  canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<{
      user?: TestPrincipal;
      organizationScope?: unknown;
    }>();
    req.user = current();
    req.organizationScope = {
      tenantWide: false,
      organizationIds: current().schools ?? [],
    };
    return true;
  },
});

const open: CanActivate = { canActivate: () => true };

/** A real Nest app over one lifecycle controller; `admit` lifts only the release gate. */
export async function lifecycleApp(options: {
  controller: Type<unknown>;
  providers: Provider[];
  db: unknown;
  principal: () => TestPrincipal;
  admit: boolean;
}): Promise<INestApplication> {
  let builder = Test.createTestingModule({
    controllers: [options.controller],
    providers: [
      ...options.providers,
      { provide: PrismaService, useValue: options.db },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue(principalGuard(options.principal))
    .overrideGuard(PlatformOperatorGrantGuard)
    .useValue(open)
    .overrideGuard(LocalePolicyCapabilityGuard)
    .useValue(open);
  if (options.admit)
    builder = builder.overrideGuard(LocalePolicyAdmissionGuard).useValue(open);
  const app = (await builder.compile()).createNestApplication();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.init();
  return app;
}
