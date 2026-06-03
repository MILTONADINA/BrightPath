// test/integration/auth_flow_integration_test.dart
//
// Proxy runner for integration_test/auth_flow_test.dart.
//
// Flutter's tool forces device-build mode for any file under integration_test/
// (see _shouldRunAsIntegrationTests in packages/flutter_tools/lib/src/commands/
// test.dart). On CI / Windows hosts without the desktop toolchain this fails
// with "Unable to find suitable Visual Studio toolchain".
//
// To keep the journey tests discoverable in integration_test/ AND runnable on
// CI as plain widget tests, each integration_test/*_test.dart exposes a
// `runXxxFlowTests()` function that we invoke from here.
//
// The on-device path (flutter drive) remains available via the main() in the
// integration_test/ files themselves.

import 'package:flutter_test/flutter_test.dart';

import '../../integration_test/auth_flow_test.dart' as integration;

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  integration.runAuthFlowTests();
}
