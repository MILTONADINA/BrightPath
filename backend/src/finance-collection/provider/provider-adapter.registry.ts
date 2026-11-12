import { Inject, Injectable, Optional } from '@nestjs/common';
import {
  isSufficientCallbackScheme,
  type ProviderAdapter,
} from './provider-adapter.interface';
import type { ProviderOperationAdmission } from './provider-admission.register';

/** Injection token for the adapters wired into this deployment. */
export const PROVIDER_ADAPTERS = 'FINANCE_COLLECTION_PROVIDER_ADAPTERS';

/**
 * Resolves the adapter an admission names. No adapter is wired by default
 * (no live keys, no approved provider), so resolution fails closed. An
 * adapter is usable only when its mode equals the admission mode (sandbox
 * never serves live and vice versa) and its callback scheme authenticates
 * the raw bytes; a shared-secret token adapter is refused.
 */
@Injectable()
export class ProviderAdapterRegistry {
  private readonly adapters: ReadonlyMap<string, ProviderAdapter>;

  constructor(
    @Optional()
    @Inject(PROVIDER_ADAPTERS)
    adapters: readonly ProviderAdapter[] | null = null,
  ) {
    const byId = new Map<string, ProviderAdapter>();
    const duplicated = new Set<string>();
    for (const adapter of adapters ?? []) {
      // A duplicated id is ambiguous: none of its adapters is usable.
      if (byId.has(adapter.adapter_id)) duplicated.add(adapter.adapter_id);
      byId.set(adapter.adapter_id, adapter);
    }
    for (const id of duplicated) byId.delete(id);
    this.adapters = byId;
  }

  resolve(admission: ProviderOperationAdmission): ProviderAdapter | undefined {
    const adapter = this.adapters.get(admission.adapter_id);
    if (!adapter) return undefined;
    if (adapter.mode !== admission.mode) return undefined;
    if (!isSufficientCallbackScheme(adapter.callback_scheme)) return undefined;
    return adapter;
  }
}
