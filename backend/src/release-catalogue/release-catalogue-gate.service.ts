import { ExecutionContext, Inject, Injectable } from '@nestjs/common';
import type { CatalogueEntry } from '../common/release-operation-catalogue.helper';
import { ReleaseCatalogueAdmissionService } from './release-catalogue-admission.service';
import { requestBinding } from './release-catalogue-binding.helper';
import {
  buildGateIndex,
  decideCatalogueGate,
  type CatalogueGateVerdict,
} from './release-catalogue-gate.helper';
import { RELEASE_CATALOGUE_ENTRIES_TOKEN } from './release-catalogue.tokens';

/**
 * Feature 39 (FR-008, US-39.3): resolves the exact compiled binding of the
 * current request and returns the catalogue verdict. The guard decides
 * whether a deny blocks (release-restricted runtime) or is report-only.
 */
@Injectable()
export class ReleaseCatalogueGateService {
  private readonly index: ReadonlyMap<string, CatalogueEntry>;

  constructor(
    @Inject(RELEASE_CATALOGUE_ENTRIES_TOKEN) entries: readonly CatalogueEntry[],
    private readonly admission: ReleaseCatalogueAdmissionService,
  ) {
    this.index = buildGateIndex(entries);
  }

  bindingOf(context: ExecutionContext): string | null {
    if (context.getType() !== 'http') return null;
    const req = context
      .switchToHttp()
      .getRequest<{ route?: { path?: unknown } }>();
    const matched =
      typeof req?.route?.path === 'string' ? req.route.path : undefined;
    return requestBinding(context.getClass(), context.getHandler(), matched);
  }

  /** Catalogue operation id of this request's compiled binding, if typed. */
  operationIdOf(context: ExecutionContext): string | null {
    const binding = this.bindingOf(context);
    const entry = binding === null ? undefined : this.index.get(binding);
    return entry?.catalogue_operation_id ?? null;
  }

  /**
   * Restricted-runtime deny-only check (INV-AUTHZ-028): the exact compiled
   * binding of this request is a typed catalogue entry of this artifact.
   * GENERIC_SYNC entries are catalogued only so they are known and classed,
   * never so they can run, so they do not count. No admission store is read.
   */
  isCompiledTypedOperation(context: ExecutionContext): boolean {
    const binding = this.bindingOf(context);
    const entry = binding === null ? undefined : this.index.get(binding);
    return (
      entry !== undefined &&
      entry.deny_only !== true &&
      entry.operation_class !== 'GENERIC_SYNC'
    );
  }

  async evaluate(
    context: ExecutionContext,
  ): Promise<{ binding: string | null; verdict: CatalogueGateVerdict }> {
    const binding = this.bindingOf(context);
    const entry = binding === null ? undefined : this.index.get(binding);
    // Only an entry that may need manifest admission costs an admission read.
    const admitted = entry
      ? await this.admission.admittedOperationIds()
      : new Set<string>();
    return {
      binding,
      verdict: decideCatalogueGate({ binding, index: this.index, admitted }),
    };
  }
}
