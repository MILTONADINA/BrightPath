/**
 * Test consumers built by Nest's container, so no spec casts a double into a
 * class type. `double` checks a service double against the class's own member
 * signatures. A delegate double of PrismaService is handed to `useValue`, whose
 * shape the container does not check.
 */
import type { Provider, Type } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import express, { type Request } from 'express';
import { TenancyLifecycleAuthority } from '../../tenancy-lifecycle/tenancy-lifecycle-authority.port';
import { SupabaseGuard } from '../supabase.guard';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthoritySourceResolver } from './authority-source.resolver';
import { ManifestTransitionAuthority } from './manifest-transition-authority';

export const EFFECT_REACHED = 'the effect was reached';

/** A request of one verified caller: it answers `user` and `headers` only. */
export const callerRequest = (user: {
  sub: string;
  tenant_id: string;
}): Request => {
  const members = new Map<string | symbol, unknown>([
    ['user', user],
    ['headers', {}],
  ]);
  return new Proxy(express.request, {
    get: (_prototype, key) => members.get(key),
  });
};

/** The real lifecycle authority over ports that answer yes. */
export const grantingAuthority = () =>
  new TenancyLifecycleAuthority(
    { isGranted: () => Promise.resolve(true) },
    { hasFreshElevation: () => Promise.resolve(true) },
  );

/** An effect a route may reach: it fits any method and says it was reached. */
export const reachedEffect = () =>
  jest.fn<Promise<never>, []>(() => Promise.reject(new Error(EFFECT_REACHED)));

export function double<T>(token: Type<T>, members: Partial<T>): Provider {
  return { provide: token, useValue: members };
}

/** A dependency the case must not use: calling any member of it throws. */
export const unused = (token: Type<unknown> | symbol): Provider => ({
  provide: token,
  useValue: {},
});

export async function testModule(providers: Provider[]) {
  return Test.createTestingModule({ providers })
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => true })
    .compile();
}

export async function built<T>(
  target: Type<T>,
  ...providers: Provider[]
): Promise<T> {
  return (await testModule([target, ...providers])).get(target);
}

export const transitionAuthority = (
  delegates: object,
  sources: AuthoritySourceResolver,
) =>
  built(
    ManifestTransitionAuthority,
    { provide: PrismaService, useValue: delegates },
    { provide: AuthoritySourceResolver, useValue: sources },
  );
