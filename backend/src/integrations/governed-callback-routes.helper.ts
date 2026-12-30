/**
 * Feature 55 GR-04/GR-05: the provider callback accounts in force. A published
 * version decides its route: it admits (enabled) or removes it, a legacy row
 * for the same route included. A draft is never read.
 */
import type { PrismaService } from '../prisma/prisma.service';
import {
  contentGuard,
  isFlag,
  isText,
  isTextList,
  nullable,
  oneOf,
  storedContent,
} from '../release-control/governed/governed.content';
import { inForceUnder } from '../release-control/governed/governed.stores';
import { CALLBACK_ACCOUNT_FAMILY } from '../release-control/governed/governed.typed-content';

export { CALLBACK_ACCOUNT_FAMILY };

export interface CallbackAccountContent {
  providerOperation: string;
  environment: 'sandbox' | 'production';
  providerAccountRef: string;
  tenantId: string;
  organizationId: string | null;
  keyRefs: string[];
  enabled: boolean;
}

export const isCallbackAccountContent = contentGuard<CallbackAccountContent>({
  providerOperation: isText,
  environment: oneOf('sandbox', 'production'),
  providerAccountRef: isText,
  tenantId: isText,
  organizationId: nullable(isText),
  keyRefs: isTextList,
  enabled: isFlag,
});

export const callbackRouteKey = (
  operation: string,
  environment: string,
  accountRef: string,
) => `${operation}|${environment}|${accountRef}`;

export type GovernedCallbackRoutes = (
  providerOperation: string,
) => Promise<CallbackAccountContent[]>;

/** Binding token for the callback service; unbound means no published route. */
export const GOVERNED_CALLBACK_ROUTES = Symbol('GOVERNED_CALLBACK_ROUTES');

export const NO_GOVERNED_CALLBACK_ROUTES: GovernedCallbackRoutes = () =>
  Promise.resolve([]);

export function governedCallbackRoutes(
  prisma: PrismaService,
): GovernedCallbackRoutes {
  return async (providerOperation) => {
    const rows = await inForceUnder(
      prisma,
      'platform',
      CALLBACK_ACCOUNT_FAMILY,
      `${providerOperation}|`,
      new Date(),
    );
    return rows.map((row) =>
      storedContent(row.content, isCallbackAccountContent),
    );
  };
}
