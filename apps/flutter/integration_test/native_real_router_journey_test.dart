import 'package:integration_test/integration_test.dart';

import '../test/core/router/native_journey_router_test.dart' as journey;

// NATIVE_APP_ARCHITECTURE §12: run the same real-router proofs on a phone.
// All identities and feeds are fixtures, not release/device custody evidence.
void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();
  journey.main();
}
