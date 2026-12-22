/** Feature 55 GR-05: server facts a callback route must agree with. */
import {
  type GovernedDb,
  governedStore,
} from '../release-control/governed/governed.stores';
import { refusal } from '../release-control/governed/governed.errors';
import { storedContent } from '../release-control/governed/governed.content';
import {
  CALLBACK_ACCOUNT_FAMILY,
  CallbackAccountContent,
  isCallbackAccountContent,
} from './governed-callback-routes.helper';

export async function assertCallbackRouteAdmissible(
  db: GovernedDb,
  recordKey: string,
  content: CallbackAccountContent,
): Promise<void> {
  const contract = await db.provider_operation_contracts.findFirst({
    where: { provider_operation: content.providerOperation },
    select: { provider_operation: true },
  });
  if (!contract) throw refusal('CALLBACK_OPERATION_UNKNOWN');
  const scope = content.organizationId
    ? await db.organizations.findFirst({
        where: { id: content.organizationId, tenant_id: content.tenantId },
        select: { id: true },
      })
    : await db.tenants.findFirst({
        where: { id: content.tenantId },
        select: { id: true },
      });
  if (!scope) throw refusal('CALLBACK_ACCOUNT_SCOPE_UNKNOWN');
  // The route key is global, so look for any OTHER tenant holding it.
  const legacy = await db.provider_callback_accounts.findFirst({
    where: {
      tenant_id: { not: content.tenantId },
      provider_operation: content.providerOperation,
      provider_account_ref: content.providerAccountRef,
      environment: content.environment,
    },
    select: { tenant_id: true },
  });
  // Read through `db`: inside the publication this is the transaction's client.
  const current = await governedStore(db, 'platform').latestPublished(
    CALLBACK_ACCOUNT_FAMILY,
    recordKey,
    new Date(),
  );
  const holders = [
    legacy?.tenant_id,
    current
      ? storedContent(current.content, isCallbackAccountContent).tenantId
      : undefined,
  ];
  if (holders.some((tenant) => tenant && tenant !== content.tenantId))
    throw refusal('CALLBACK_ROUTE_BOUND_TO_ANOTHER_TENANT');
}
