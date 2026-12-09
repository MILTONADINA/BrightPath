// Shared test harness for the attendance correction tests (not a test file).
import 'package:brightpath/core/capabilities/capability_projection.dart';
import 'package:brightpath/core/capabilities/capability_projection_source.dart';
import 'package:brightpath/core/capabilities/capability_providers.dart';
import 'package:brightpath/features/attendance/correction/committed_attendance_mark.dart';
import 'package:brightpath/l10n/app_localizations_generated/l10n/app_localizations.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_localizations/flutter_localizations.dart'
    show GlobalWidgetsLocalizations;
import 'package:cupertino_ui/cupertino_ui.dart'
    show GlobalCupertinoLocalizations;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

const testCommitId = '11111111-1111-4111-8111-111111111111';
const testLearnerId = '22222222-2222-4222-8222-222222222222';
const testOperationId = 'test.attendance.mark.correct';

const _me =
    CapabilityPrincipal(userId: 'u1', tenantId: 't1', organizationId: 's1');

CommittedAttendanceMark testMark({int version = 1, String status = 'ABSENT'}) =>
    CommittedAttendanceMark.fromWire(
      {
        'commit_id': testCommitId,
        'learner_id': testLearnerId,
        'version_no': version,
        'status': status,
      },
      learnerName: 'Amina K.',
    )!;

class FixedCapabilitySource implements CapabilityProjectionSource {
  final Set<String> ids;
  final int fetchedAt;
  const FixedCapabilitySource(this.ids, this.fetchedAt);

  @override
  Future<CapabilityProjection> load(CapabilityPrincipal principal) async =>
      CapabilityProjection.fetched(
        releaseState: CapabilityReleaseState.admitted,
        reasonCode: 'admitted',
        admittedOperationIds: ids,
        complete: true,
        principal: principal,
        fetchedAtMs: fetchedAt,
      );
}

/// Pumps [child] one hour after commit, far past any undo window.
Future<void> pumpAdmitted(
  WidgetTester tester,
  Widget child, {
  Set<String> admitted = const {testOperationId},
}) async {
  const oneHour = 3600000;
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        capabilityPrincipalProvider.overrideWithValue(_me),
        capabilityClockProvider.overrideWithValue(() => oneHour),
        capabilityProjectionSourceProvider
            .overrideWithValue(FixedCapabilitySource(admitted, oneHour)),
      ],
      child: MaterialApp(
        localizationsDelegates: const [
          AppLocalizations.delegate,
          GlobalMaterialLocalizations.delegate,
          GlobalWidgetsLocalizations.delegate,
          GlobalCupertinoLocalizations.delegate,
        ],
        supportedLocales: AppLocalizations.supportedLocales,
        home: Scaffold(body: SingleChildScrollView(child: child)),
      ),
    ),
  );
  await tester.pumpAndSettle();
}
