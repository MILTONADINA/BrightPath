import type { Request } from 'express';
import type { PrismaService } from '../prisma/prisma.service';
import {
  requestGrantPrincipalId,
  requestTenantId,
} from '../common/request-identity';
import { sessionProven } from './country-profiles-publish.guard';
import {
  resolveCountryProfilePrincipal,
  type CountryProfilePrincipal,
} from './country-profiles.helper';

/** Verified caller identity as read from the JWT plus the requested school header. */
export interface CountryProfileCaller {
  readonly tenantId: string;
  readonly actorId: string;
  readonly requestedOrganizationId?: unknown;
  readonly secondFactorProven?: boolean;
}

/** A support session is refused: a school's records answer its own people. */
export function countryProfileCaller(
  req: Request,
  organizationId?: string,
): CountryProfileCaller {
  return {
    tenantId: requestTenantId(req),
    actorId: requestGrantPrincipalId(req),
    requestedOrganizationId: organizationId,
    secondFactorProven: sessionProven(req),
  };
}

/** The caller's one school, carrying the session's second-factor proof. */
export async function schoolPrincipalOf(
  prisma: PrismaService,
  caller: CountryProfileCaller,
): Promise<CountryProfilePrincipal> {
  const principal = await resolveCountryProfilePrincipal(
    prisma,
    caller.tenantId,
    caller.actorId,
    caller.requestedOrganizationId,
  );
  return {
    ...principal,
    secondFactorProven: caller.secondFactorProven === true,
  };
}
