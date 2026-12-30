import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { financeCollectionRowActivatable } from '../finance-collection-activation.register';
import type { ProviderAdapter } from './provider-adapter.interface';
import { ProviderAdapterRegistry } from './provider-adapter.registry';
import {
  findAdmission,
  PROVIDER_OPERATION_ADMISSIONS,
  type ProviderOperationAdmission,
  type ProviderOperationKind,
} from './provider-admission.register';

/** Injection token so a sandbox harness can supply its own register. */
export const PROVIDER_ADMISSION_REGISTER =
  'FINANCE_COLLECTION_PROVIDER_REGISTER';

/** Requirement rows whose activation gates each provider path (FR-030). */
export const PROVIDER_ROW = {
  INITIATE: 'BP-PAYMENT-INITIATE-001',
  CALLBACK: 'BP-PAYMENT-CALLBACK-001',
  SETTLE: 'BP-PAYMENT-SETTLE-001',
  RECONCILE: 'BP-PAYMENT-RECONCILE-001',
  REFUND: 'BP-PAYMENT-REFUND-001',
} as const;
export type ProviderRow = (typeof PROVIDER_ROW)[keyof typeof PROVIDER_ROW];

export interface AdmittedOperation {
  readonly admission: ProviderOperationAdmission;
  readonly adapter: ProviderAdapter;
}

/**
 * FR-011 per-operation admission. An operation is usable only when (1) its
 * requirement row is activatable (no PENDING global-acceptance cell), (2) the
 * register holds exactly one enabled, fully named entry for the operation id
 * AND the requested kind (an inbound-collection entry never admits payout,
 * recurring mandate or refund, FR-012), and (3) an adapter of the same mode
 * with a raw-bytes signature scheme is wired. Every refusal is the same
 * uniform error with no reason (FR-001).
 */
@Injectable()
export class ProviderAdmissionService {
  private readonly logger = new Logger('finance.provider.admission');
  private readonly register: readonly ProviderOperationAdmission[];

  constructor(
    private readonly adapters: ProviderAdapterRegistry,
    @Optional()
    @Inject(PROVIDER_ADMISSION_REGISTER)
    register: readonly ProviderOperationAdmission[] | null = null,
    @Optional()
    @Inject('FINANCE_COLLECTION_ROW_ACTIVATABLE')
    private readonly rowActivatable: (
      row: string,
    ) => boolean = financeCollectionRowActivatable,
  ) {
    this.register = register ?? PROVIDER_OPERATION_ADMISSIONS;
  }

  /** True when a requirement row has no PENDING global-acceptance cell. */
  rowActive(row: ProviderRow): boolean {
    return this.rowActivatable(row);
  }

  /** Resolve an admitted operation or undefined; never throws. */
  find(
    catalogueOperationId: string,
    kind: ProviderOperationKind,
    rows: readonly ProviderRow[],
  ): AdmittedOperation | undefined {
    if (!rows.every((row) => this.rowActivatable(row))) return undefined;
    const admission = findAdmission(this.register, catalogueOperationId, kind);
    if (!admission) return undefined;
    const adapter = this.adapters.resolve(admission);
    return adapter ? { admission, adapter } : undefined;
  }

  /** Resolve an admitted operation or refuse uniformly. */
  require(
    catalogueOperationId: string,
    kind: ProviderOperationKind,
    rows: readonly ProviderRow[],
  ): AdmittedOperation {
    const admitted = this.find(catalogueOperationId, kind, rows);
    if (!admitted) {
      this.logger.warn(`denied kind=${kind} reason=not_admitted`);
      throw new DomainException(
        ErrorCode.FINANCE_PROVIDER_NOT_ADMITTED,
        'This provider operation is not available',
      );
    }
    return admitted;
  }
}
