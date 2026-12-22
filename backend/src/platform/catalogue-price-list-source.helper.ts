import type {
  OperationMapProjection,
  PlanProjection,
  PublicationRequest,
  PublicationSourcePort,
  PublicationTx,
  ReviewedPublication,
} from './catalogue-publication.types';

/** Implemented by the authoritative platform price-list lane. The resolver
 * locks the current approved terms and their separate review through commit;
 * no amount, feature, protected recovery operation or map membership is guessed.
 */
export interface PlatformPriceListProjectionPort {
  loadApprovedProjection(
    tx: PublicationTx,
    request: PublicationRequest & {
      family: 'plan_entitlements' | 'entitlement_operation_maps';
    },
  ): Promise<
    | (ReviewedPublication & {
        projection: PlanProjection | OperationMapProjection;
      })
    | null
  >;
}
export class PriceListPublicationSource implements PublicationSourcePort {
  constructor(private readonly priceList: PlatformPriceListProjectionPort) {}
  load(tx: PublicationTx, request: PublicationRequest) {
    const family = request.family;
    if (
      family !== 'plan_entitlements' &&
      family !== 'entitlement_operation_maps'
    )
      return Promise.resolve(null);
    return this.priceList.loadApprovedProjection(tx, { ...request, family });
  }
}
