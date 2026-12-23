/**
 * TEST support: mounts one governed-record controller with the real validation
 * pipe and a stand-in principal, and asks the real release guard about each of
 * its routes in a release runtime.
 */
import {
  CanActivate,
  ExecutionContext,
  INestApplication,
  Provider,
  Type,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Test } from '@nestjs/testing';
import { SupabaseGuard } from '../../../auth/supabase.guard';
import { RolesGuard } from '../../../auth/roles.guard';
import { ReleaseAdmissionGuard } from '../../../common/guards/release-admission.guard';
import { BrightPathValidationPipe } from '../../../common/validation/brightpath-validation.pipe';

/** The request facts the two authentication guards would have set. */
export interface Principal {
  user: { sub: string; tenant_id?: string };
  organizationScope?: { tenantWide: boolean; organizationIds: string[] };
}

export async function governedApp(
  controller: Type<unknown>,
  providers: Provider[],
  principal: () => Principal,
): Promise<INestApplication> {
  const signIn: CanActivate = {
    canActivate: (context: ExecutionContext) => {
      Object.assign(context.switchToHttp().getRequest(), principal());
      return true;
    },
  };
  const module = await Test.createTestingModule({
    controllers: [controller],
    providers,
  })
    .overrideGuard(SupabaseGuard)
    .useValue(signIn)
    .overrideGuard(RolesGuard)
    .useValue({ canActivate: () => true })
    .compile();
  const app = module.createNestApplication();
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
  return app;
}

/** Routes of the controller that a production runtime would serve (none). */
export async function servedInRelease(
  controller: Type<unknown>,
): Promise<string[]> {
  const saved = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  const guard = new ReleaseAdmissionGuard(new Reflector());
  const routes = Object.entries(
    Object.getOwnPropertyDescriptors(controller.prototype),
  );
  const served: string[] = [];
  try {
    for (const [name, descriptor] of routes) {
      const handler: unknown = descriptor.value;
      if (name === 'constructor' || typeof handler !== 'function') continue;
      const context = new ExecutionContextHost([], controller, handler);
      try {
        await guard.canActivate(context);
        served.push(name);
      } catch {
        // refused: the expected outcome
      }
    }
  } finally {
    process.env.NODE_ENV = saved;
  }
  return served;
}
