// INV-VERIFY-024-TOPOLOGY: Verifies app_bootstrap.dart textual delegation runs the reinstall purge before Supabase Auth initialisation.
// ADR-012 falsifier F9 (reinstall purge), ADR-012 section 3 /
// OWNER-NATIVE-001 item 3 (the install-marker clause is not minted yet).
// Fakes only the platform secure-storage channel (the plugin's test
// platform); the marker is a real file in a temp directory.
import 'dart:io';

import 'package:brightpath/app_bootstrap.dart';
import 'package:brightpath/core/auth/app_secure_storage.dart';
import 'package:brightpath/core/auth/install_marker.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:path_provider_platform_interface/path_provider_platform_interface.dart';
import 'package:plugin_platform_interface/plugin_platform_interface.dart';
import 'package:shared_preferences/shared_preferences.dart';

Map<String, String> _leftovers() => {
      'sb-ref-auth-token': '{"refresh_token":"old"}',
      'auth_identity_user-1': '{}',
      'sync_session_user_id': 'user-1',
      'native_revocation_capability.s1': 'cap',
      'drift_db_key': 'k',
    };

/// Records which Keychain accessibility each deleteAll targets: the plugin's
/// mock platform ignores options, so it cannot tell the two purges apart.
class _RecordingStorage extends FlutterSecureStorage {
  _RecordingStorage();
  final deletedWith = <AppleOptions?>[];

  @override
  Future<void> deleteAll({
    AppleOptions? iOptions,
    AndroidOptions? aOptions,
    LinuxOptions? lOptions,
    WebOptions? webOptions,
    AppleOptions? mOptions,
    WindowsOptions? wOptions,
  }) async =>
      deletedWith.add(iOptions);

  @override
  Future<Map<String, String>> readAll({
    AppleOptions? iOptions,
    AndroidOptions? aOptions,
    LinuxOptions? lOptions,
    WebOptions? webOptions,
    AppleOptions? mOptions,
    WindowsOptions? wOptions,
  }) async =>
      const {};
}

/// The app-support directory `initCritical` resolves for the install marker.
class _SupportPathProvider extends PathProviderPlatform
    with MockPlatformInterfaceMixin {
  _SupportPathProvider(this.path);

  final String path;

  @override
  Future<String?> getApplicationSupportPath() async => path;
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  late Directory dir;
  late SandboxInstallMarker marker;

  setUp(() async {
    dir = await Directory.systemTemp.createTemp('f9-');
    marker = SandboxInstallMarker(() async => dir);
    // Bootstrap owns the production marker; in a test it must land in [dir].
    PathProviderPlatform.instance = _SupportPathProvider(dir.path);
  });
  tearDown(() => dir.delete(recursive: true));

  test(
      'F9 ADR-012-S3 OWNER-NATIVE-001-3 missing install marker deletes every '
      'leftover entry before Auth is admitted, then writes the marker',
      () async {
    final keychain = _leftovers();
    FlutterSecureStorage.setMockInitialValues(keychain);
    Map<String, String>? seenAtAdmission;
    await admitAuthAfterReinstallPurge(
      storage: appSecureStorage,
      marker: marker,
      admitAuth: () async => seenAtAdmission = Map.of(keychain),
    );
    expect(seenAtAdmission, isEmpty);
    expect(await marker.exists(), isTrue);
  });

  test('F9 ADR-012-S3 present marker leaves entries untouched', () async {
    final keychain = _leftovers();
    FlutterSecureStorage.setMockInitialValues(keychain);
    await marker.write();
    expect(
      await purgeSecureStorageOnReinstall(
        storage: appSecureStorage,
        marker: marker,
      ),
      isFalse,
    );
    expect(keychain, _leftovers());
  });

  test(
      'F9 ADR-012-S3 a failing purge (locked keychain) writes no marker and '
      'never admits Auth', () async {
    // The plugin's test platform clears its map; an unmodifiable map makes
    // the platform delete fail the way a locked keychain does.
    FlutterSecureStorage.setMockInitialValues(Map.unmodifiable(_leftovers()));
    var admitted = false;
    await expectLater(
      admitAuthAfterReinstallPurge(
        storage: appSecureStorage,
        marker: marker,
        admitAuth: () async => admitted = true,
      ),
      throwsA(isA<UnsupportedError>()),
    );
    expect(admitted, isFalse);
    expect(await marker.exists(), isFalse);
  });

  test(
      'F9 ADR-012-S3 the purge targets both the current and the legacy '
      'Keychain accessibility', () async {
    final storage = _RecordingStorage();
    await purgeSecureStorageOnReinstall(storage: storage, marker: marker);
    expect(storage.deletedWith, [null, legacyWhenUnlockedIOSOptions]);
    expect(await marker.exists(), isTrue);
  });

  test(
      'F9 wiring: app_bootstrap runs the install-marker purge before it '
      'admits Auth', () {
    final src = File('lib/app_bootstrap.dart').readAsStringSync();
    final purge = src.indexOf('admitAuthAfterReinstallPurge');
    final admission = src.indexOf('Supabase.initialize(');
    expect(purge, isNonNegative);
    expect(admission, isNonNegative);
    expect(purge, lessThan(admission));
    // The delegated purge is the install-marker module's, not a look-alike.
    expect(src, contains("import 'core/auth/install_marker.dart';"));
  });

  // The falsifier the ADR table names: fake Keychain with leftovers and no
  // install marker; fail if Auth is admitted before every entry is deleted.
  // initCritical() is the real admission path, so this is what proves the
  // bootstrap wiring rather than the helper alone.
  test(
    'ADR-012 F9 (apps/flutter/lib/app_bootstrap.dart calls '
    'admitAuthAfterReinstallPurge before Supabase.initialize) a fake '
    'Keychain with leftovers and no install marker is emptied before Auth is '
    'admitted',
    () async {
      final keychain = _leftovers();
      FlutterSecureStorage.setMockInitialValues(keychain);
      SharedPreferences.setMockInitialValues({});
      expect(
        await marker.exists(),
        isFalse,
        reason: 'fixture: no install marker, so a reinstall is simulated',
      );
      await initCritical();
      expect(
        keychain,
        isEmpty,
        reason: 'Auth was admitted while leftover custody entries remained',
      );
      expect(
        await marker.exists(),
        isTrue,
        reason: 'the purge must record the install for the next launch',
      );
    },
  );
}
