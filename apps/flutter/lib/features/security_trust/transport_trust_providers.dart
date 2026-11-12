// Feature 80 FR-015: exposes the transport-trust state of the shared
// ApiClient to presentation widgets. Local UI state only; never authority.
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api/api_client.dart';
import '../../core/security/transport_trust_interceptor.dart';

final transportTrustMonitorProvider = Provider<TransportTrustMonitor>(
  (ref) => ref.watch(apiClientProvider).trustMonitor,
);
