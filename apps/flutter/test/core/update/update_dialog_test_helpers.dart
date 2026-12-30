// test/core/update/update_dialog_test_helpers.dart
//
// Shared test helpers for UpdateDialog split tests.

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:brightpath/core/update/update_dialog.dart';
import 'package:brightpath/core/update/update_checker.dart';
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_service.dart';

import '../../helpers/fake_secure_storage.dart';

VersionCheckResult makeResult({
  String currentVersion = '2.0.0',
  String minimumVersion = '1.0.0',
  String updateUrl = 'https://play.google.com/store/apps/details?id=com.brightpath',
  bool isForceUpdate = false,
}) {
  return VersionCheckResult(
    currentVersion: currentVersion,
    minimumVersion: minimumVersion,
    updateUrl: updateUrl,
    isForceUpdate: isForceUpdate,
  );
}

Widget buildGate({
  required UpdateCheckState state,
  Widget child = const Text('App Content'),
}) {
  final fakeStorage = FakeSecureStorage();
  return ProviderScope(
    overrides: [
      apiClientProvider.overrideWithValue(ApiClient(storage: fakeStorage)),
      isOnlineProvider.overrideWithValue(true),
      syncStateProvider.overrideWithValue(
        const SyncState(pendingCount: 0, failedCount: 0),
      ),
      updateCheckStateProvider.overrideWith((_) async => state),
    ],
    child: MaterialApp(home: UpdateGate(child: child)),
  );
}
