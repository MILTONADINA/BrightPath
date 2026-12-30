import 'package:brightpath/core/auth/home_role.dart';
import 'package:brightpath/core/capabilities/capability_home_gate.dart';
import 'package:brightpath/core/capabilities/capability_projection.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

const _principal = CapabilityPrincipal(userId: 'user-1', tenantId: 'tenant-1');
const _context =
    CapabilityContext(principal: _principal, nowMs: 1000, maxAgeMs: 100);

void main() {
  test('unbound home dashboards never load business data by role label', () {
    final projection = CapabilityProjection.fetched(
      releaseState: CapabilityReleaseState.admitted,
      reasonCode: 'admitted',
      admittedOperationIds: ['BP-TIMETABLE-VIEW-001', 'admin', '/home'],
      complete: true,
      principal: _principal,
      fetchedAtMs: 1000,
    );
    for (final home in HomeRole.values) {
      expect(
        homeNeedsNeutralLanding(home, projection, _context),
        isTrue,
        reason: home.name,
      );
    }
  });

  testWidgets('home is a data-free landing without feature adapters',
      (tester) async {
    await tester.pumpWidget(const MaterialApp(home: CapabilityGatedHome()));
    expect(find.byType(CapabilityNeutralHome), findsOneWidget);
    expect(find.text(CapabilityNeutralHome.message), findsOneWidget);
  });
}
