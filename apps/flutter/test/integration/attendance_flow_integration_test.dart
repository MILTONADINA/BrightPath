// test/integration/attendance_flow_integration_test.dart
//
// Proxy runner for integration_test/attendance_flow_test.dart. See the
// sibling auth_flow_integration_test.dart for the rationale.

import 'package:flutter_test/flutter_test.dart';

import '../../integration_test/attendance_flow_test.dart' as integration;

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  integration.runAttendanceFlowTests();
}
