/// What a delivery or connectivity signal proves (feature 41 FR-006; mirrors
/// `signalProves` in the backend `ui-outcome.policy.ts`).
///
/// Interface-online is not backend-reachable, queued is not saved,
/// provider-accepted is not settled or delivered, and push is not read. A
/// view may only claim what its strongest received signal proves.
library;

enum DeliverySignal {
  interfaceOnline,
  backendReachable,
  queued,
  serverCommitted,
  providerAccepted,
  providerSettled,
  delivered,
  pushReceived,
  read,
}

const Map<DeliverySignal, Set<DeliverySignal>> _proves = {
  DeliverySignal.interfaceOnline: {DeliverySignal.interfaceOnline},
  DeliverySignal.backendReachable: {
    DeliverySignal.interfaceOnline,
    DeliverySignal.backendReachable,
  },
  DeliverySignal.queued: {DeliverySignal.queued},
  DeliverySignal.serverCommitted: {DeliverySignal.serverCommitted},
  DeliverySignal.providerAccepted: {DeliverySignal.providerAccepted},
  DeliverySignal.providerSettled: {
    DeliverySignal.providerAccepted,
    DeliverySignal.providerSettled,
  },
  DeliverySignal.delivered: {DeliverySignal.delivered},
  DeliverySignal.pushReceived: {DeliverySignal.pushReceived},
  DeliverySignal.read: {DeliverySignal.delivered, DeliverySignal.read},
};

/// True only when receiving [signal] is evidence for [claim].
bool signalProves(DeliverySignal signal, DeliverySignal claim) =>
    _proves[signal]!.contains(claim);
