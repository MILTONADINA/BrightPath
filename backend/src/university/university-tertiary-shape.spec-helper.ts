import type { Abstract, Type } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { selectHonouringPrisma } from '../common/testing/prisma-select.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { TertiaryCapabilityGrants } from './university-capability-grants';
import {
  buildTertiaryPrisma,
  type Tables,
} from './university-tertiary-prisma.spec-helper';

/**
 * The real tertiary controller and services over the in-memory tertiary
 * Prisma, made to honour `select` like the real client, for the
 * response-shape specs (INV-CONTRACT-023). Every capability is granted: the
 * authorization paths are proved by the feature specs, not here.
 */
export async function tertiaryShapeController<T>(
  controller: Type<T>,
  services: Type<unknown>[],
  tables: Tables,
  extra: Array<{
    provide: Type<unknown> | Abstract<unknown>;
    useValue: unknown;
  }> = [],
): Promise<T> {
  const moduleRef = await Test.createTestingModule({
    controllers: [controller],
    providers: [
      ...services,
      {
        provide: PrismaService,
        useValue: selectHonouringPrisma(buildTertiaryPrisma(tables)),
      },
      {
        provide: TertiaryCapabilityGrants,
        useValue: { has: () => Promise.resolve(true) },
      },
      ...extra,
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(RolesGuard)
    .useValue({ canActivate: () => true })
    .compile();
  return moduleRef.get(controller);
}

/** True when the handler publishes its 200 body as an array of its DTO. */
export function publishesArray(
  controller: Type<unknown>,
  handler: string,
): boolean {
  const method: unknown = (controller.prototype as Record<string, unknown>)[
    handler
  ];
  const responses = (
    typeof method === 'function'
      ? Reflect.getMetadata('swagger/apiResponse', method)
      : undefined
  ) as Record<string, { isArray?: boolean }> | undefined;
  return responses?.['200']?.isArray === true;
}
